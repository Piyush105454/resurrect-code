import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowLeft,
  Blocks,
  Cloud,
  CodeXml,
  FileText,
  FolderKanban,
  GitPullRequest,
  Globe,
  LogOut,
  Menu,
  Rocket,
  Settings,
  SquareTerminal,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '../features/auth/AuthContext';
import Brand from './Brand';
import './shell.css';

const projectLinks = [
  ['overview', 'Overview', Blocks],
  ['deployments', 'Deployments', Rocket],
  ['logs', 'Logs', FileText],
  ['domains', 'Custom domains', Globe],
  ['settings', 'Project settings', Settings],
] as const;
export type ProjectSection = (typeof projectLinks)[number][0];

interface Props {
  children: React.ReactNode;
  project?: {
    id: string;
    name: string;
    section: ProjectSection;
    onSection: (s: ProjectSection) => void;
  };
  headerRight?: React.ReactNode;
  title?: React.ReactNode;
}

export default function AppShell({ children, project, headerRight, title }: Props) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname, hash } = useLocation();
  const [open, setOpen] = useState(false);
  function item(to: string, label: string, Icon: LucideIcon) {
    return (
      <Link to={to} onClick={() => setOpen(false)} aria-current={pathname + hash === to ? 'page' : undefined}>
        <Icon />
        {label}
      </Link>
    );
  }
  return (
    <div className="account-shell">
      {open && <button className="shell-shade" aria-label="Dismiss menu" onClick={() => setOpen(false)} />}
      <aside className={open ? 'shell-open' : ''}>
        <div className="shell-identity">
          <Brand />
          <button className="shell-toggle" aria-label="Close menu" onClick={() => setOpen(false)}>
            <X />
          </button>
        </div>
        <nav aria-label="Workspace">
          {project ? (
            <>
              {item('/dashboard', 'All projects', ArrowLeft)}
              <h2 title={project.name}>{project.name}</h2>
              {item('/projects/' + project.id, 'Code editor', CodeXml)}
              {item('/checks?project=' + project.id, 'Builds & reviews', GitPullRequest)}
              {projectLinks.map(([id, name, Icon]) => (
                <button
                  key={id}
                  aria-current={project.section === id ? 'page' : undefined}
                  onClick={() => {
                    project.onSection(id);
                    setOpen(false);
                  }}
                >
                  <Icon />
                  {name}
                </button>
              ))}
            </>
          ) : (
            <>
              <h2>Workspace</h2>
              {item('/dashboard', 'Projects', FolderKanban)}
              {item('/editor', 'Code editor', CodeXml)}
              {item('/editor?tool=compiler', 'Compiler & terminal', SquareTerminal)}
              {item('/checks', 'Builds & reviews', GitPullRequest)}
            </>
          )}
          <h2>Infrastructure</h2>
          {item('/settings#ssh', 'AWS & SSH', Cloud)}
          {item('/vm', 'Server health', Activity)}
          {item('/settings', 'Settings', Settings)}
        </nav>
        <div className="shell-user">
          <span>{user?.name?.[0]?.toUpperCase()}</span>
          <div className="min-w-0 flex-1">
            <p className="truncate">{user?.name}</p>
            <p className="truncate text-xs text-neutral-400">{user?.email}</p>
          </div>
          <button
            title="Sign out"
            aria-label="Sign out"
            onClick={async () => {
              await logout();
              navigate('/');
            }}
          >
            <LogOut size={17} />
          </button>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="shell-top">
          <button className="shell-toggle" aria-label="Open menu" onClick={() => setOpen(true)}>
            <Menu />
          </button>
          <div className="font-semibold tracking-tight truncate">{title ?? project?.name}</div>
          {headerRight && <div className="shell-buttons">{headerRight}</div>}
        </header>
        {children}
      </div>
    </div>
  );
}
