import Brand from '../../components/Brand';
import { Link } from 'react-router-dom';

/**
 * Shared layout for the sign-in and sign-up pages. Same black/neutral theme as the
 * landing page and dashboard: centered form, faint grid behind it, logo on top.
 */
export default function AuthLayout({ title, subtitle, children, footer }: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-black text-white antialiased flex flex-col">
      <div
        aria-hidden
        className="fixed inset-0 opacity-[0.12] pointer-events-none"
        style={{
          backgroundImage:
            'linear-gradient(to right, #404040 1px, transparent 1px), linear-gradient(to bottom, #404040 1px, transparent 1px)',
          backgroundSize: '56px 56px',
          maskImage: 'radial-gradient(ellipse 50% 45% at 50% 40%, black 20%, transparent 75%)',
          WebkitMaskImage: 'radial-gradient(ellipse 50% 45% at 50% 40%, black 20%, transparent 75%)',
        }}
      />

      <header className="relative h-14 px-6 flex items-center">
        <Brand/>
        <Link className="ml-auto text-sm text-violet-300" to="/editor">Open editor</Link>
      </header>
      <main className="relative flex-1 flex items-center justify-center px-6 pb-16">
        <div className="account-card w-full max-w-md">
          <h1 className="text-2xl font-semibold tracking-tight text-center">{title}</h1>
          <p className="mt-2 text-sm text-neutral-500 text-center">{subtitle}</p>
          <div className="mt-8">{children}</div>
          <p className="mt-8 text-center text-sm text-neutral-500">{footer}</p>
        </div>
      </main>
    </div>
  );
}

export const authInputCls =
  'w-full h-10 bg-black border border-neutral-800 rounded-md px-3 text-sm text-white placeholder:text-neutral-600 focus:outline-none focus:border-neutral-500 transition-colors';

export function AuthField({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-sm text-neutral-300">{label}</label>
      {children}
    </div>
  );
}

export function AuthError({ message }: { message: string }) {
  if (!message) return null;
  return <p role="alert" className="text-sm text-red-400 border border-red-900/60 rounded-md px-3 py-2">{message}</p>;
}

export function AuthSubmit({ loading, label, loadingLabel }: { loading: boolean; label: string; loadingLabel: string }) {
  return (
    <button type="submit" disabled={loading}
      className="w-full h-10 rounded-md bg-violet-600 text-white text-sm font-medium hover:bg-violet-500 disabled:opacity-60 disabled:cursor-not-allowed transition-colors">
      {loading ? loadingLabel : label}
    </button>
  );
}
