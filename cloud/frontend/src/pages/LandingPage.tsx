import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  CircleCheck,
  CircleX,
  Cloud,
  CodeXml,
  GitBranch,
  GitPullRequest,
  Menu,
  Play,
  Sparkles,
  SquareTerminal,
  Terminal,
  X,
} from 'lucide-react';
import { useAuth } from '../features/auth/AuthContext';
import Brand from '../components/Brand';
import './LandingPage.css';

const tools = [
  {
    Icon: CodeXml,
    title: 'Code editor',
    text: 'Edit across files with IntelliSense, live preview and integrated Git.',
    path: '/editor',
    color: 'lavender',
  },
  {
    Icon: SquareTerminal,
    title: 'Compiler & terminal',
    text: 'Compile TypeScript, run Python and work in a Docker shell.',
    path: '/editor?tool=compiler',
    color: 'blue',
  },
  {
    Icon: Cloud,
    title: 'AWS & SSH',
    text: 'Connect an EC2 instance, deploy your app and monitor its health.',
    path: '/settings#ssh',
    color: 'gold',
  },
];

function Stack() {
  return (
    <div className="scene" aria-hidden="true">
      <div className="grid-plane" />
      <svg viewBox="0 0 640 530" fill="none" className="circuits">
        <defs>
          <linearGradient id="trace">
            <stop stopColor="#241c45" />
            <stop offset=".54" stopColor="#ae90ff" />
            <stop offset="1" stopColor="#3a266b" />
          </linearGradient>
        </defs>
        <g stroke="url(#trace)" strokeWidth="1.3">
          <path d="M67 115v73l141 83m-155-139v67l114 67M351 190l132-78h65m-74 83 92-55h48M335 374l117 68h104M125 374l-76-46H0m254 54-121 72H30M242 397l-136 81H0" />
          <path
            d="M231 339 91 420H37m435-105 88 52h75m-160-34 77 45h100M366 116l94-54h88"
            strokeDasharray="3 5"
          />
        </g>
        {[
          [67, 188],
          [53, 135],
          [49, 328],
          [133, 454],
          [548, 112],
          [452, 442],
          [560, 367],
          [91, 420],
          [614, 140],
          [460, 62],
        ].map(([x, y]) => (
          <circle key={x} cx={x} cy={y} r="3" fill="#cbb7ff" />
        ))}
      </svg>
      <img width="1160" height="1107" fetchPriority="high" src="/stack.webp" alt="" />
      <div className="satellite term">
        <Terminal />
      </div>
      <div className="satellite cloud">
        <Cloud />
      </div>
      <div className="satellite branch">
        <GitBranch />
      </div>
    </div>
  );
}

const stages = [
  {
    label: 'Build log',
    code: [
      '$ npm run build',
      '> tsc && vite build',
      '',
      'src/user.ts(3,10) · TS18048',
      '‘user.name’ is possibly ‘undefined’.',
    ],
    status: 'Build failed',
  },
  {
    label: 'Proposed fix',
    code: [
      'function displayName(user: User) {',
      '-  return user.name.trim();',
      '+  return user.name?.trim() || "Guest";',
      '}',
    ],
    status: 'Patch ready for review',
  },
  {
    label: 'Checks',
    code: ['$ npm test', '', '✓ Missing name', '✓ Empty name', '✓ Extra whitespace'],
    status: '3 tests passed',
  },
];
function ReviewDemo() {
  const [active, select] = useState(0);
  const stage = stages[active];
  return (
    <section id="review" className="frame review-block">
      <div>
        <div className="tag">
          <GitPullRequest />
          Pull request review
        </div>
        <h2>
          Find the bug
          <br />
          before you merge.
        </h2>
        <p>Follow a failed build through a suggested fix and three checks. You decide what ships.</p>
        <Link className="link-arrow" to="/checks">
          Open code reviews <ArrowRight size={16} />
        </Link>
      </div>
      <div className="diff">
        <header>
          <i />
          <i />
          <i />
          <span>user.ts</span>
          <small>Example</small>
        </header>
        <div className="choices">
          {stages.map(({ label }, i) => (
            <button key={label} aria-pressed={i === active} onClick={() => select(i)}>
              {label}
            </button>
          ))}
        </div>
        <pre>
          {stage.code.map((str, i) => (
            <div key={i} className={str.startsWith('-') ? 'bad' : /^[+✓]/.test(str) ? 'good' : ''}>
              {str || ' '}
            </div>
          ))}
        </pre>
        <footer>
          {active ? <CircleCheck size={16} /> : <CircleX size={16} color="#ff818c" />}
          {stage.status}
          <button onClick={() => select((active + 1) % 3)}>
            {['Review patch', 'View checks', 'Replay'][active]} <ArrowRight size={14} />
          </button>
        </footer>
      </div>
    </section>
  );
}

export default function LandingPage() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  return (
    <div className="home">
      <header className="mast">
        <div className="frame bar">
          <Brand />
          <nav className={open ? 'expanded' : ''} onClick={() => setOpen(false)}>
            <a href="#platform">Platform</a>
            <Link to="/editor">Editor</Link>
            <a href="#review">Code review</a>
            <Link to="/settings#ssh">Deployments</Link>
          </nav>
          <div className="account">
            {!user && <Link to="/login">Sign in</Link>}
            <Link className="start" to={user ? '/dashboard' : '/register'}>
              {user ? 'Dashboard' : 'Get started'} <ArrowUpRight size={16} />
            </Link>
            <button
              className="mobile-nav"
              aria-label="Toggle navigation"
              aria-expanded={open}
              onClick={() => setOpen(!open)}
            >
              {open ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      <main>
        <section className="frame hero">
          <div className="intro">
            <a className="tag" href="#review">
              <Sparkles size={15} /> AI-powered cloud IDE
            </a>
            <h1>
              Code. Build.
              <br />
              <span>Ship faster.</span>
            </h1>
            <p>Write code, review pull requests with AI, and deploy to AWS from one browser workspace.</p>
            <div className="actions">
              <Link className="primary" to="/editor">
                Open editor <ArrowRight size={19} />
              </Link>
              <a href="#review">
                <Play size={15} /> Try the demo
              </a>
            </div>
            <small>
              <Check size={15} /> No installation <span /> <Check size={15} /> Start without an account
            </small>
          </div>
          <Stack />
        </section>
        <section className="frame tools" id="platform" aria-label="Workspace tools">
          {tools.map(({ Icon, title, text, path, color }) => (
            <Link key={title} to={path} className={color}>
              <div className="icon">
                <Icon strokeWidth={1.8} />
              </div>
              <ArrowUpRight className="corner" size={20} />
              <h3>{title}</h3>
              <p>{text}</p>
            </Link>
          ))}
        </section>
        <ReviewDemo />
      </main>
      <footer className="frame base">
        <Brand />
        <Link to="/dashboard">Projects</Link>
        <Link to="/checks">Reviews</Link>
        <Link to="/settings">Settings</Link>
      </footer>
    </div>
  );
}
