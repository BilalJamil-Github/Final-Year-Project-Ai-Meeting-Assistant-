-- Additive schema: legacy meetings/tasks/google_tokens remain untouched.
-- App uses opaque Google sessions, not Supabase Auth. All data access is server-side.
begin;
create extension if not exists pgcrypto;
create table if not exists mi_sessions(token_hash text primary key,email text not null,name text not null,expires_at timestamptz not null);
create table if not exists mi_organizations(id uuid primary key default gen_random_uuid(),name text not null,created_at timestamptz default now());
create table if not exists mi_members(org_id uuid references mi_organizations on delete cascade,email text not null,role text not null check(role in ('pm','developer','client')),primary key(org_id,email));
create table if not exists mi_projects(id uuid primary key default gen_random_uuid(),org_id uuid not null references mi_organizations on delete cascade,name text not null,description text not null default '',scope text not null default '',exclusions text not null default '',created_at timestamptz default now());
create table if not exists mi_project_members(project_id uuid references mi_projects on delete cascade,email text not null,role text not null check(role in ('pm','developer','client')),primary key(project_id,email));
create table if not exists mi_meetings(id uuid primary key default gen_random_uuid(),project_id uuid not null references mi_projects on delete cascade,title text not null,occurred_at timestamptz not null default now(),source text not null,status text not null default 'queued',segments jsonb not null default '[]',analysis jsonb,approved_client jsonb,error text,conference_name text,ingest_key text not null,created_by text not null,created_at timestamptz not null default now(),processed_at timestamptz,processing_model text,unique(project_id,ingest_key),unique(id,project_id));
create table if not exists mi_analysis_versions(id uuid primary key default gen_random_uuid(),meeting_id uuid not null references mi_meetings on delete cascade,analysis jsonb not null,model text,created_at timestamptz not null default now());
create table if not exists mi_tasks(id uuid primary key default gen_random_uuid(),project_id uuid not null,meeting_id uuid not null,title text not null,description text not null default '',owner text,deadline text,priority text not null default 'Medium',status text not null default 'To Do' check(status in ('To Do','In Progress','Blocked','Done')),evidence jsonb not null default '[]',acceptance_criteria jsonb not null default '[]',jira_key text,jira_url text,jira_state text not null default 'not_synced',foreign key(meeting_id,project_id) references mi_meetings(id,project_id) on delete cascade);
create table if not exists mi_scope(id uuid primary key default gen_random_uuid(),project_id uuid not null,meeting_id uuid not null,title text not null,reason text not null,impact text not null,status text not null default 'Needs Review' check(status in ('Needs Review','Confirmed In Scope','Change Request','Approved','Rejected')),evidence jsonb not null default '[]',foreign key(meeting_id,project_id) references mi_meetings(id,project_id) on delete cascade);
create table if not exists mi_connections(email text not null,provider text not null,secret text not null,label text not null,primary key(email,provider));
create table if not exists mi_subscriptions(id text primary key,email text not null,project_id uuid not null references mi_projects on delete cascade,target text not null,expires_at timestamptz,state text not null default 'ACTIVE');
create table if not exists mi_events(event_id text primary key,subscription_id text not null,payload jsonb not null,created_at timestamptz default now());
create table if not exists mi_jobs(id uuid primary key default gen_random_uuid(),meeting_id uuid not null unique references mi_meetings on delete cascade,email text not null,resource_name text,attempts int not null default 0,state text not null default 'pending',run_after timestamptz not null default now(),locked_at timestamptz,error text);
create table if not exists mi_audit(id uuid primary key default gen_random_uuid(),project_id uuid not null references mi_projects on delete cascade,email text not null,action text not null,created_at timestamptz not null default now());
create table if not exists mi_notifications(id uuid primary key default gen_random_uuid(),email text not null,message text not null,read boolean not null default false,created_at timestamptz not null default now());
create table if not exists mi_shares(token_hash text primary key,meeting_id uuid not null references mi_meetings on delete cascade,report jsonb not null,expires_at timestamptz not null,created_by text not null);
create table if not exists mi_extension_tokens(token_hash text primary key,email text not null,expires_at timestamptz not null);
create index if not exists mi_members_email on mi_members(email);
create index if not exists mi_pm_email on mi_project_members(email);
create index if not exists mi_meetings_project on mi_meetings(project_id,created_at desc);
create index if not exists mi_jobs_due on mi_jobs(state,run_after);
create index if not exists mi_audit_project on mi_audit(project_id,created_at desc);
create index if not exists mi_tasks_project on mi_tasks(project_id);
-- Deny direct browser access. Server service role bypasses RLS and checks every request.
do $$ declare t text; begin
foreach t in array array['mi_analysis_versions','mi_sessions','mi_organizations','mi_members','mi_projects','mi_project_members','mi_meetings','mi_tasks','mi_scope','mi_connections','mi_subscriptions','mi_events','mi_jobs','mi_audit','mi_notifications','mi_shares','mi_extension_tokens'] loop
execute format('alter table %I enable row level security',t);
execute format('revoke all on %I from anon, authenticated',t);
execute format('grant all on %I to service_role',t);
end loop;end $$;
create or replace function mi_create_workspace(p_name text,p_email text) returns uuid language plpgsql security invoker as $$ declare oid uuid;begin
insert into mi_organizations(name) values(p_name) returning id into oid;
insert into mi_members values(oid,p_email,'pm');return oid;end $$;
create or replace function mi_claim_job(p_id uuid) returns setof mi_jobs language sql security invoker as $$
update mi_jobs set state='running',locked_at=now(),attempts=attempts+1 where id=p_id and attempts<5 and ((state='pending' and run_after<=now()) or(state='running' and locked_at<now()-interval '5 minutes')) returning *;
$$;
create or replace function mi_finish_job(p_job uuid,p_analysis jsonb) returns void language plpgsql security invoker as $$
declare mid uuid;pid uuid;actor text;item jsonb;begin
select meeting_id,email into mid,actor from mi_jobs where id=p_job and state='running' for update;
if mid is null then raise exception 'Job not running';end if;
select project_id into pid from mi_meetings where id=mid for update;
-- Reprocessing keeps manually edited tasks and Jira mappings; reports can change independently.
if not exists(select 1 from mi_meetings where id=mid and analysis is not null) then
for item in select * from jsonb_array_elements(p_analysis->'actionItems') loop
insert into mi_tasks(project_id,meeting_id,title,description,owner,deadline,priority,evidence,acceptance_criteria) values(pid,mid,item->>'title',item->>'description',item->>'owner',item->>'deadline',item->>'priority',item->'evidence',item->'acceptanceCriteria');end loop;
for item in select * from jsonb_array_elements(p_analysis->'scopeChanges') loop
insert into mi_scope(project_id,meeting_id,title,reason,impact,evidence) values(pid,mid,item->>'title',item->>'reason',item->>'impact',item->'evidence');end loop;end if;
insert into mi_analysis_versions(meeting_id,analysis,model) select mid,p_analysis,processing_model from mi_meetings where id=mid;
update mi_meetings set analysis=p_analysis,status='ready',error=null,processed_at=now() where id=mid;
update mi_jobs set state='done',error=null where id=p_job;
insert into mi_audit(project_id,email,action) values(pid,actor,'Meeting intelligence generated');
insert into mi_notifications(email,message) values(actor,'Your meeting report is ready for review.');end $$;
revoke all on function mi_create_workspace(text,text),mi_claim_job(uuid),mi_finish_job(uuid,jsonb) from public,anon,authenticated;
grant execute on function mi_create_workspace(text,text),mi_claim_job(uuid),mi_finish_job(uuid,jsonb) to service_role;
commit;
