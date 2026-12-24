import Link from "next/link";
import { AudioLines, ArrowUpRight, ShieldCheck } from "lucide-react";
export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; detail?: string }>;
}) {
  const { error, detail } = await searchParams;
  return (
    <main className="login-page">
      <section className="login-story">
        <Link href="/" className="brand">
          <AudioLines /> Meeting Intelligence
        </Link>
        <div>
          <p className="eyebrow">FROM TALK TO TRACTION</p>
          <h1>
            A little less
            <br />
            “what did
            <br />
            we agree?”
          </h1>
          <p>
            Your meeting context, decisions and next steps.
            <br />
            Finally in one place.
          </p>
        </div>
        <p>Built for the people building software.</p>
      </section>
      <section className="login-form">
        <div className="login-box">
          <span className="brand-symbol">
            <AudioLines />
          </span>
          <h2>Welcome to clarity.</h2>
          <p>
            Sign in to create a workspace or access a project your team has
            shared with you.
          </p>
          {error && (
            <div
              role="alert"
              style={{
                background: "#fef2f2",
                border: "1px solid #fecaca",
                color: "#991b1b",
                borderRadius: 10,
                padding: "10px 12px",
                fontSize: 14,
                marginBottom: 12,
              }}
            >
              {error === "denied"
                ? "Google sign-in was cancelled."
                : detail || "Sign-in failed. Check the terminal for details."}
            </div>
          )}
          <a href="/api/auth/google" className="button full">
            Continue with Google <ArrowUpRight size={17} />
          </a>
          <div className="notice">
            <ShieldCheck size={20} />
            <p>
              Google authorizes access to your available Meet transcripts.
              Meeting capture only starts with your explicit action.
            </p>
          </div>
          <Link href="/demo" className="text-link">
            Just exploring? Open the labeled demo →
          </Link>
          <p className="muted small">
            Running locally? <Link href="/guide">Follow the setup guide</Link>{" "}
            before connecting.
          </p>
        </div>
      </section>
    </main>
  );
}
