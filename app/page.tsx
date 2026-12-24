import Link from "next/link";
import {
  ArrowUpRight,
  ArrowRight,
  Check,
  AudioLines,
  Code2,
  Layers,
  ShieldCheck,
  ChevronRight,
} from "lucide-react";
export default function Landing() {
  return (
    <div className="landing">
      <nav className="landing-nav">
        <Link className="brand" href="/">
          <span className="brand-symbol">
            <AudioLines size={20} />
          </span>
          Meeting Intelligence<span className="tiny-badge">FYP</span>
        </Link>
        <div className="nav-links">
          <a href="#how">How it works</a>
          <a href="#perspectives">Perspectives</a>
          <Link href="/guide">Documentation</Link>
        </div>
        <Link href="/login" className="button secondary">
          Open workspace <ArrowUpRight size={16} />
        </Link>
      </nav>
      <main>
        <section className="hero">
          <div className="hero-copy">
            <p className="eyebrow">
              <span className="green-dot" /> BUILT FOR SOFTWARE TEAMS
            </p>
            <h1>
              The meeting ends.
              <br />
              The clarity
              <br />
              <em>starts here.</em>
            </h1>
            <p className="hero-description">
              Turn conversations into decisions, actionable tasks, and a shared
              understanding. One meeting. Three useful perspectives.
            </p>
            <div className="hero-actions">
              <Link href="/login" className="button">
                Create your workspace <ArrowRight size={17} />
              </Link>
              <Link href="/demo" className="text-link">
                Explore the demo <ArrowUpRight size={16} />
              </Link>
            </div>
            <p className="hero-foot">
              <Check size={14} /> Evidence-linked insights <span>·</span> Review
              before sharing
            </p>
          </div>
          <div className="hero-visual">
            <div className="visual-orbit" />
            <div className="floating-note">
              <span className="status-dot" /> Conversation → clarity
            </div>
            <div className="preview-window">
              <div className="preview-bar">
                <span className="window-dots">● ● ●</span>
                <span>Meeting Intelligence</span>
                <span className="tiny-badge">ILLUSTRATIVE DEMO</span>
              </div>
              <div className="preview-content">
                <div className="between">
                  <p className="eyebrow">PRODUCT / WEEKLY SYNC</p>
                  <span className="pill green">Ready for review</span>
                </div>
                <h2>
                  Good ideas.
                  <br />
                  Clear next steps.
                </h2>
                <div className="preview-tabs">
                  <span className="selected">Overview</span>
                  <span>Developer</span>
                  <span>PM</span>
                  <span>Client</span>
                </div>
                <div className="preview-summary">
                  <AudioLines size={22} />
                  <div>
                    <strong>The decisions that matter</strong>
                    <p>
                      Checkout improvements are agreed. The new referral flow
                      needs a scope review.
                    </p>
                  </div>
                </div>
                <div className="preview-task">
                  <span className="checkbox">
                    <Check size={12} />
                  </span>
                  <span>
                    Improve checkout error states
                    <small>Frontend · Needs owner review</small>
                  </span>
                  <span className="pill">High</span>
                </div>
                <div className="preview-task">
                  <span className="checkbox" />
                  <span>
                    Document payment retry behavior
                    <small>Backend · Source segment #8</small>
                  </span>
                  <ChevronRight size={17} />
                </div>
                <div className="scope-note">
                  <span>↗</span>
                  <div>
                    <strong>A request worth reviewing</strong>
                    <p>Referral rewards are outside the current baseline.</p>
                  </div>
                  <span className="pill amber">Scope</span>
                </div>
              </div>
            </div>
            <div className="evidence-card">
              <ShieldCheck size={20} />
              <div>
                <strong>Grounded in the conversation</strong>
                <small>Follow an insight back to its source.</small>
              </div>
            </div>
          </div>
        </section>
        <div className="integration-strip">
          <span>FROM CONVERSATION TO DELIVERY</span>
          <b>Google Meet</b>
          <span>+</span>
          <b>Chrome captions</b>
          <span>+</span>
          <b>Gemini</b>
          <span>→</span>
          <b>Jira</b>
        </div>
        <section className="landing-section" id="how">
          <div className="section-heading">
            <p className="eyebrow">LESS ADMIN. MORE UNDERSTANDING.</p>
            <h2>
              A simpler path from
              <br />
              “we discussed” to “we delivered.”
            </h2>
          </div>
          <div className="three-grid">
            {[
              [
                "01",
                "Bring the conversation",
                "Connect an authorized Google Meet transcript, capture visible captions, or paste your meeting notes.",
              ],
              [
                "02",
                "Find the signal",
                "Extract decisions, tasks, blockers and potential scope changes—with transcript evidence.",
              ],
              [
                "03",
                "Move work forward",
                "Review ownership, approve client updates, and send selected action items to Jira.",
              ],
            ].map(([n, t, d]) => (
              <article className="feature-step" key={n}>
                <span className="step-number">{n}</span>
                <h3>{t}</h3>
                <p>{d}</p>
              </article>
            ))}
          </div>
        </section>
        <section className="perspectives" id="perspectives">
          <div className="section-heading">
            <p className="eyebrow">SAME CONVERSATION. DIFFERENT NEEDS.</p>
            <h2>
              Clarity for everyone
              <br />
              in the room.
            </h2>
          </div>
          <div className="three-grid">
            {[
              [
                Code2,
                "For developers",
                "The implementation, without the guesswork.",
                "Technical requirements, dependencies and evidence-backed action items.",
              ],
              [
                Layers,
                "For project managers",
                "Keep the project moving in the right direction.",
                "Ownership, blockers, deadlines and requests that may change your scope.",
              ],
              [
                ShieldCheck,
                "For clients",
                "The update that is actually useful.",
                "Reviewed decisions, deliverables and next steps. Internal notes stay internal.",
              ],
            ].map(([Icon, k, t, d], i) => {
              const I = Icon as typeof Code2;
              return (
                <article className="perspective-card" key={i}>
                  <I size={24} />
                  <p className="eyebrow">{k as string}</p>
                  <h3>{t as string}</h3>
                  <p>{d as string}</p>
                </article>
              );
            })}
          </div>
        </section>
        <section className="bottom-cta">
          <p className="eyebrow">GIVE YOUR NEXT MEETING A PURPOSE.</p>
          <h2>Leave with more than notes.</h2>
          <Link href="/demo" className="button">
            Take a look inside <ArrowUpRight size={17} />
          </Link>
        </section>
      </main>
      <footer>
        <span className="brand">Meeting Intelligence</span>
        <span>BSCS Final Year Project · Muhammad Bilal Jamil</span>
        <Link href="/guide">Setup & documentation</Link>
      </footer>
    </div>
  );
}
