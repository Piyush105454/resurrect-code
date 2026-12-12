import { useLayoutEffect, useRef } from "react";
import { basicSetup } from "codemirror";
import { EditorView, keymap } from "@codemirror/view";
import { EditorState, Compartment } from "@codemirror/state";
import { indentWithTab } from "@codemirror/commands";
import { oneDark } from "@codemirror/theme-one-dark";
import { html } from "@codemirror/lang-html";
import { javascript } from "@codemirror/lang-javascript";
import { css } from "@codemirror/lang-css";
import { json } from "@codemirror/lang-json";
import type { Files } from "./starter";

export function language(path: string) {
  const ext = path.split(".").pop();
  return (
    {
      js: "JavaScript",
      jsx: "JavaScript",
      ts: "TypeScript",
      tsx: "TypeScript",
      html: "HTML",
      css: "CSS",
      json: "JSON",
      md: "Markdown",
    }[ext] || "Plain text"
  );
}
function syntax(path: string) {
  switch (language(path)) {
    case "HTML":
      return html();
    case "JavaScript":
    case "TypeScript":
      return javascript({
        typescript: language(path) === "TypeScript",
        jsx: path.endsWith("x"),
      });
    case "CSS":
      return css();
    case "JSON":
      return json();
    default:
      return [];
  }
}

type Props = {
  files: Files;
  path: string;
  wrap: boolean;
  editor: React.MutableRefObject<EditorView>;
  change: (path: string, value: string) => void;
  cursor: (pos: string) => void;
};
export function CodePane({ files, path, wrap, editor, change, cursor }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const history = useRef(new Map<string, EditorState>());
  const wrapping = useRef(new Compartment());
  useLayoutEffect(() => {
    for (const name of history.current.keys())
      if (!Object.prototype.hasOwnProperty.call(files, name))
        history.current.delete(name);
  }, [files]);
  useLayoutEffect(() => {
    if (!path) return;
    const report = (state: EditorState) => {
      const offset = state.selection.main.head,
        line = state.doc.lineAt(offset);
      cursor("Ln " + line.number + ", Col " + (offset - line.from + 1));
    };
    const state =
      history.current.get(path) ??
      EditorState.create({
        doc: files[path],
        extensions: [
          basicSetup,
          oneDark,
          syntax(path),
          keymap.of([indentWithTab]),
          wrapping.current.of([]),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) change(path, update.state.doc.toString());
            if (update.selectionSet || update.docChanged) report(update.state);
          }),
        ],
      });
    const view = new EditorView({ parent: host.current, state });
    editor.current = view;
    report(state);
    return () => {
      history.current.set(path, view.state);
      view.destroy();
      editor.current = null;
    };
  }, [path]);
  useLayoutEffect(() => {
    editor.current?.dispatch({
      effects: wrapping.current.reconfigure(
        wrap ? EditorView.lineWrapping : [],
      ),
    });
  }, [wrap, path]);
  return <div className="code-host" ref={host} />;
}
