import { useEffect, useRef, useState } from 'react';
import { Monitor, Smartphone, RefreshCw, X } from 'lucide-react';
import type { ProjectFile } from '../../types';
import { makeDebugDocument } from './debugDocument';

export default function PreviewPane({
  entry,
  files,
  refresh,
  onLine,
  close,
}: {
  entry: ProjectFile;
  files: ProjectFile[];
  refresh: number;
  onLine: (line: string) => void;
  close: () => void;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [mobile, setMobile] = useState(false);
  const [key, reload] = useState(0);
  useEffect(() => {
    let port: MessagePort | undefined;
    function connect(e: MessageEvent) {
      if (
        e.source !== frame.current?.contentWindow ||
        e.origin !== 'null' ||
        e.data !== 'cloudforge-debug-ready' ||
        !e.ports[0]
      )
        return;
      port?.close();
      port = e.ports[0];
      port.onmessage = (m) => {
        if (typeof m.data === 'string') onLine(m.data);
      };
    }
    window.addEventListener('message', connect);
    const timer = setTimeout(() => {
      try {
        if (frame.current) frame.current.srcdoc = makeDebugDocument(entry, files, true);
      } catch (e) {
        onLine('Preview failed: ' + (e as Error).message);
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      port?.close();
      window.removeEventListener('message', connect);
    };
  }, [files, entry, onLine, refresh, key]);
  return (
    <aside className="web-preview">
      <div>
        <span className="signal" />
        Live preview
        <button title="Desktop" aria-pressed={!mobile} onClick={() => setMobile(false)}>
          <Monitor />
        </button>
        <button title="Phone" aria-pressed={mobile} onClick={() => setMobile(true)}>
          <Smartphone />
        </button>
        <button title="Refresh preview" onClick={() => reload((k) => k + 1)}>
          <RefreshCw />
        </button>
        <button title="Close preview" onClick={close}>
          <X />
        </button>
      </div>
      <iframe
        title="Live preview"
        sandbox="allow-scripts"
        referrerPolicy="no-referrer"
        ref={frame}
        style={{ maxWidth: mobile ? 360 : '100%' }}
      />
    </aside>
  );
}
