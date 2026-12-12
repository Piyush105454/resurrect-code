import { Cloud, Bot, Server } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Link } from "react-router-dom";
import { Navbar, DashboardLink } from "@/components/landing/Navbar";
import { HeroSection } from "@/components/landing/HeroSection";
import {
  Github,
  Boxes,
  FileJson,
  Atom,
  Triangle,
  Workflow,
  SquareTerminal,
  GitPullRequest,
  ScanSearch,
  PanelsTopLeft,
  CodeXml,
  FolderSearch,
  ArrowUpRight,
} from "lucide-react";
import "./landing.css";

const tools = [
  [Github, "GitHub"],
  [Workflow, "GitHub Actions"],
  [Triangle, "Vercel"],
  [Atom, "React"],
  [FileJson, "TypeScript"],
  [Boxes, "WebContainers"],
] as const;
const features = [
  [
    FolderSearch,
    "Project dashboard",
    "Track repositories and investigate failed deployments.",
    "/dashboard",
  ],
  [
    CodeXml,
    "Browser editor",
    "Search files, edit multiple tabs and export your project as a ZIP.",
    "/editor",
  ],
  [
    PanelsTopLeft,
    "Live preview",
    "Run HTML, CSS and JavaScript side by side with console output.",
    "/editor",
  ],
  [
    Github,
    "GitHub workspace",
    "Open a repository by owner and name to explore its source.",
    "/github-ide",
  ],
  [
    SquareTerminal,
    "Build logs",
    "Follow the output of a build and locate the first failing step.",
    "/dashboard",
  ],
  [
    GitPullRequest,
    "Code review",
    "Inspect suggested changes before merging them into your branch.",
    "/github-ide",
  ],
  [Cloud, "CloudOne IDE", "Copy your local workspace to a cloud project or import a GitHub repository.", "/cloud/dashboard"],
  [Bot, "AI coding agent", "Explore a project and review code changes with a configured AI provider.", "/cloud/"],
  [Server, "Docker deployments", "Connect a server, inspect deployment logs and check VM health.", "/cloud/settings"],
] as const;

export default function Index() {
  const { user } = useAuth();
  return (
    <div className="landing">
      <Navbar />
      <main>
        <HeroSection />
        <div id="tech">
          <div className="bound tech">
            {tools.map(([Icon, label]) => (
              <span key={label}>
                <Icon />
                {label}
              </span>
            ))}
          </div>
        </div>
        <section id="features" className="bound block-section">
          <div className="eyebrow">
            <CodeXml />
            Developer tools
          </div>
          <h2>From build log to working code.</h2>
          <div className="capabilities">
            {features.map(([Icon, title, body, path]) => (
              <Link
                key={title}
                to={path} reloadDocument={path.startsWith("/cloud/")}
                onClick={() => {
                  if (path === "/dashboard" && !user)
                    sessionStorage.setItem("guest_mode", "true");
                }}
              >
                <ArrowUpRight />
                <Icon />
                <h3>{title}</h3>
                <p>{body}</p>
              </Link>
            ))}
          </div>
        </section>
        <section className="bound block-section" id="how-it-works">
          <div className="eyebrow">
            <ScanSearch />
            How it works
          </div>
          <h2>Fix a failing build in three steps.</h2>
          <ol>
            {[
              "Open a project and select a failed build to inspect its logs.",
              "Compare the failing code with the suggested patch in the editor.",
              "Run the relevant checks and review the changes before opening a pull request.",
            ].map((step, i) => (
              <li key={step}>
                <span>0{i + 1}</span>
                {step}
              </li>
            ))}
          </ol>
          <DashboardLink />
        </section>
      </main>
      <footer className="bound">
        © {new Date().getFullYear()} ResurrectCI<Link to="/editor">Editor</Link>
        <Link to="/github-ide">GitHub workspace</Link>
      </footer>
    </div>
  );
}
