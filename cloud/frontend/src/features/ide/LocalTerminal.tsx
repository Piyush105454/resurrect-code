import { useState, useRef, useEffect } from 'react';
import type { ProjectFile } from '../../types';

export default function LocalTerminal({
  files,
  open,
  run,
  log,
  setLog,
}: {
  files: ProjectFile[];
  open: (file: ProjectFile) => void;
  run: () => void;
  log: string;
  setLog: (value: string) => void;
}) {
  const [input, edit] = useState('');
  const end = useRef<HTMLFormElement>(null);
  const history = useRef<string[]>([]);
  const cursor = useRef(0);
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' });
  }, [log]);
  function submit() {
    if (!input.trim()) return;
    const [command, ...args] = input.trim().split(/\s+/);
    const path = args.join(' ');
    const target = files.find((f) => f.path === path);
    history.current.push(input);
    cursor.current = history.current.length;
    let reply = '';
    switch (command) {
      case 'help':
        reply =
          'ls · pwd · cat <file> · open <file> · run · clear\nUse a saved project for the Docker shell.';
        break;
      case 'pwd':
        reply = '/workspace';
        break;
      case 'ls':
        reply = files.map((f) => f.path + (f.isDirectory ? '/' : '')).join('  ');
        break;
      case 'cat':
      case 'open':
        if (!target || target.isDirectory) reply = 'File not found: ' + path;
        else if (command === 'cat') reply = target.content;
        else open(target);
        break;
      case 'clear':
        setLog('');
        edit('');
        return;
      case 'run':
        run();
        break;
      default:
        reply = 'Unknown local command. Type help to see available commands.';
    }
    setLog((log + '\n❯ ' + input + '\n' + reply).slice(-50000));
    edit('');
  }
  return (
    <div
      className="ide-panel-content browser-shell"
      onClick={() => end.current?.querySelector('input')?.focus()}
    >
      <pre>{log}</pre>
      <form
        ref={end}
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        ❯{' '}
        <input
          value={input}
          aria-label="Local terminal"
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => edit(e.target.value)}
          onKeyDown={(e) => {
            if (!['ArrowUp', 'ArrowDown'].includes(e.key)) return;
            e.preventDefault();
            cursor.current = Math.max(
              0,
              Math.min(history.current.length, cursor.current + (e.key === 'ArrowUp' ? -1 : 1)),
            );
            edit(history.current[cursor.current] ?? '');
          }}
        />
      </form>
    </div>
  );
}
