import { loader } from '@monaco-editor/react';
import type { editor } from 'monaco-editor';

// Compile the active editor model with the bundled TypeScript language worker.
export async function compile(model: editor.ITextModel) {
  const monaco = await loader.init();
  const uri = model.uri;
  const version = model.getVersionId();
  const worker = await (await monaco.typescript.getTypeScriptWorker())(uri);
  const path = uri.toString();
  const errors = [
    ...(await worker.getSyntacticDiagnostics(path)),
    ...(await worker.getSemanticDiagnostics(path)),
  ];
  if (errors.length)
    throw new Error(
      errors
        .map((d) => {
          const position = model.getPositionAt(d.start ?? 0);
          return (
            'Line ' +
            position.lineNumber +
            ' · TS' +
            d.code +
            ' ' +
            (typeof d.messageText === 'string' ? d.messageText : d.messageText.messageText)
          );
        })
        .join('\n'),
    );
  const output = await worker.getEmitOutput(path);
  if (model.isDisposed() || model.getVersionId() !== version)
    throw new Error('File changed during compilation. Run again.');
  const js = output.outputFiles.find((f: { name: string }) => f.name.endsWith('.js'));
  if (!js) throw new Error('No JavaScript was emitted.');
  return js.text;
}

// Never evaluate user code on the application origin. This disposable, opaque
// document only accepts scripts included in its own source and has no network.
export function executeSnippet(source: string, output: (line: string) => void) {
  const frame = document.createElement('iframe');
  frame.hidden = true;
  frame.sandbox.add('allow-scripts');
  const log = (e: MessageEvent) => {
    if (e.source === frame.contentWindow && typeof e.data === 'string') output(e.data.slice(0, 4000));
  };
  window.addEventListener('message', log);
  frame.srcdoc = `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none';script-src 'unsafe-inline' data:;base-uri 'none';form-action 'none'">
    <script>
      const printLine=(...args)=>parent.postMessage(args.map(x=>typeof x==='object'?JSON.stringify(x):String(x)).join(' '),'*')
      console.log=console.info=console.warn=console.error=printLine
      window.onerror=m=>printLine(String(m))
      window.onunhandledrejection=e=>printLine(String(e.reason))
    </script><script type="module" src="data:text/javascript;charset=utf-8,${encodeURIComponent(source)}"></script>`;
  document.body.appendChild(frame);
  const stop = () => {
    window.removeEventListener('message', log);
    frame.remove();
  };
  const timer = setTimeout(stop, 15000);
  return () => {
    clearTimeout(timer);
    stop();
  };
}
