-- Supabase -> SQL Editor mein ek baar run karein
create table if not exists google_tokens (
  email text primary key,
  refresh_token text not null,
  updated_at timestamptz not null default now()
);
alter table google_tokens enable row level security; -- koi policy nahi: sirf service role key access kar sakti hai
