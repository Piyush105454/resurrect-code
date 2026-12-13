import { ArrowUpRight, LogOut, Menu, SquareTerminal, X } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";

export function DashboardLink() {
  const { user } = useAuth();
  return (
    <Link
      className="launch"
      to="/dashboard"
      onClick={() => {
        if (!user) sessionStorage.setItem("guest_mode", "true");
      }}
    >
      {user ? "Dashboard" : "Get started"}
      <ArrowUpRight />
    </Link>
  );
}

export function Navbar() {
  const [open, setOpen] = useState(false);
  const { user, signOut } = useAuth();
  return (
    <header>
      <nav className="bound">
        <Link to="/" className="wordmark">
          <SquareTerminal />
          Resurrect<span>CI</span>
        </Link>
        <div
          id="site-links"
          className={open ? "links expanded" : "links"}
          onClick={() => setOpen(false)}
        >
          <a href="#features">Features</a>
          <a href="#how-it-works">How it works</a>
          <a href="#tech">Tech stack</a>
          <Link to="/editor">Editor</Link>
          <a href="/cloud/">CloudOne AI</a>
        </div>
        <DashboardLink />
        {user && (
          <button aria-label="Sign out" onClick={() => signOut()}>
            <LogOut />
          </button>
        )}
        <button
          className="menu"
          aria-label="Toggle navigation"
          aria-controls="site-links"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
      </nav>
    </header>
  );
}
