import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  CodeXml,
  GitBranch,
  GitPullRequest,
  Braces,
  Terminal,
  CircleCheck,
  CircleX,
  FileDiff,
  Sparkles,
  Workflow,
  RotateCcw,
  Check,
  Copy,
} from "lucide-react";

const steps = [
  {
    title: "Build log",
    icon: Terminal,
    lines: [
      "$ npm run build",
      "",
      "> web@1.0.0 build",
      "> tsc && vite build",
      "",
      "src/user.ts(3,10) · TS18048",
      "'user.name' is possibly 'undefined'.",
    ],
    status: "Build failed",
  },
  {
    title: "Proposed fix",
    icon: FileDiff,
    lines: [
      "export function displayName(",
      "  user: User",
      ") {",
      "-  return user.name.trim();",
      "+  return user.name?.trim()",
      '+    || "Guest";',
      "}",
    ],
    status: "Patch ready for review",
  },
  {
    title: "Checks",
    icon: CircleCheck,
    lines: [
      "$ npm test",
      "",
      "✓ Trims whitespace",
      "✓ Handles missing names",
      "✓ Falls back on empty strings",
      "",
      "3 tests passed",
    ],
    status: "All checks passed",
  },
];
export function HeroSection() {
  const [active, select] = useState(1);
  const [copied, setCopied] = useState(false);
  const step = steps[active];
  return (
    <section className="hero bound">
      <div>
        <div className="eyebrow">
          <Workflow /> AI for CI/CD
        </div>
        <h1>
          Build failed?
          <br />
          <span>Bring it back.</span>
        </h1>
        <p>
          Trace a broken build to the line that caused it. Review an
          AI‑suggested fix, test it, and ship a pull request from one workspace.
        </p>
        <div className="actions">
          <Link className="launch" to="/editor">
            <CodeXml />
            Open editor
          </Link>
          <a className="outline-link" href="#how-it-works">
            How it works
            <ArrowRight />
          </a>
        </div>
        <small>Start coding in your browser. No sign-in required.</small>
      </div>
      <div className="art">
        <div className="tile braces">
          <Braces />
        </div>
        <div className="tile branch">
          <GitBranch />
        </div>
        <div className="tile pull">
          <GitPullRequest />
        </div>
        <div className="example">
          <div className="window">
            <i />
            <i />
            <i />
            <span>src/user.ts</span>
            <em>DEMO</em>
          </div>
          <div className="switch">
            {steps.map(({ title, icon: Icon }, i) => (
              <button
                key={title}
                aria-pressed={active === i}
                onClick={() => {
                  select(i);
                  setCopied(false);
                }}
              >
                <Icon />
                {title}
              </button>
            ))}
          </div>
          <div className="snippet" aria-live="polite">
            {step.lines.map((line, i) => (
              <div
                key={i}
                className={
                  line.startsWith("-")
                    ? "minus"
                    : /^[+✓]/.test(line)
                      ? "plus"
                      : ""
                }
              >
                <b>{i + 1}</b>
                {line
                  .split(/(export|function|return|User|displayName|"Guest")/g)
                  .map((token, k) => (
                    <span
                      key={k}
                      className={
                        k % 2 === 0
                          ? ""
                          : token === "User" || token === "displayName"
                            ? "blue"
                            : "purple"
                      }
                    >
                      {token}
                    </span>
                  ))}
              </div>
            ))}
          </div>
          <div className="result">
            {active === 0 ? (
              <CircleX color="#ff808f" />
            ) : active === 1 ? (
              <Sparkles />
            ) : (
              <CircleCheck />
            )}
            {step.status}
            <button
              aria-label="Restart demo"
              title="Restart demo"
              onClick={() => {
                select(0);
                setCopied(false);
              }}
            >
              <RotateCcw />
            </button>
            {active === 1 && (
              <button
                aria-label="Copy corrected code"
                title="Copy corrected code"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(
                      step.lines
                        .filter((s) => !s.startsWith("-"))
                        .map((s) => s.replace(/^\+/, ""))
                        .join("\n"),
                    );
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1800);
                  } catch {
                    window.alert(
                      "Clipboard unavailable. Select the code to copy it manually.",
                    );
                  }
                }}
              >
                {copied ? <Check /> : <Copy />}
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
