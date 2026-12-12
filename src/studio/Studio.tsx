import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import {
  Files as Explorer,
  Search,
  Settings2,
  Plus,
  Download,
  Play,
  PanelRight,
  ChevronDown,
  ChevronRight,
  FileCode2,
  Hash,
  FileText,
  Braces,
  X,
  RotateCw,
  Terminal,
  Monitor,
  Smartphone,
  Check,
  SquareTerminal,
  Github,
  CloudUpload,
  Trash2,
  Save,
  FolderOpen,
  WrapText,
  Upload,
  Maximize2,
  Minimize2,
  CodeXml,
  Undo2,
  Redo2,
} from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { openSearchPanel } from "@codemirror/search";
import { undo, redo } from "@codemirror/commands";
import type { EditorView } from "@codemirror/view";
import { starter, type Files } from "./starter";
import { CodePane, language } from "./CodePane";
import { preview } from "./preview";
import "./studio.css";

const storage = "resurrect:studio:v1";
function load(): Files {
  try {
    const files = JSON.parse(localStorage.getItem(storage));
    if (
      typeof files?.["index.html"] === "string" &&
      Object.values(files).every((v) => typeof v === "string")
    )
      return files;
  } catch {}
  return starter;
}

function FileIcon({ path }: { path: string }) {
  const lang = language(path);
  if (lang === "JavaScript" || lang === "TypeScript")
    return <b className="file-js">{lang === "JavaScript" ? "JS" : "TS"}</b>;
  const Icon =
    lang === "HTML"
      ? CodeXml
      : lang === "CSS"
        ? Hash
        : lang === "JSON"
          ? Braces
          : FileText;
  return <Icon size={16} color={lang === "HTML" ? "#ff906e" : "#76bafa"} />;
}

export default function Studio() {
  const [files, setFiles] = useState(load);
  const latest = useRef(files);
  latest.current = files;
  useEffect(
    () => () => {
      try {
        localStorage.setItem(storage, JSON.stringify(latest.current));
      } catch {
        toast.error("Local storage full. Export a copy before leaving.");
      }
    },
    [],
  );
  const [tabs, setTabs] = useState(() => Object.keys(files).slice(0, 3));
  const [path, setPath] = useState(tabs[0]);
  const [panel, setPanel] = useState(innerWidth > 1050 ? "Files" : "");
  const [show, setShow] = useState(innerWidth > 760);
  const [phone, setPhone] = useState(false);
  const [full, setFull] = useState(false);
  const [logs, setLogs] = useState<string[]>([]);
  const [consoleOpen, setConsole] = useState(true);
  const [status, setStatus] = useState("Saving…");
  const [src, setSrc] = useState(() => preview(files));
  const [revision, refresh] = useState(0);
  const [wrap, setWrap] = useState(true);
  const [size, font] = useState(14);
  const [pos, cursor] = useState("");
  const [modal, setModal] = useState("");
  const [query, filter] = useState("");
  const [search, setSearch] = useState("");
  const [live, setLive] = useState(true);
  const editor = useRef<EditorView>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const upload = useRef<HTMLInputElement>(null);

  function save() {
    try {
      localStorage.setItem(storage, JSON.stringify(files));
      setStatus("Saved locally");
      return true;
    } catch {
      setStatus("Save failed · Export ZIP");
    }
  }
  function run() {
    setLogs([]);
    setSrc(preview(files));
    refresh((n) => n + 1);
    setShow(true);
    if (innerWidth <= 760) setPanel("");
  }
  useEffect(() => {
    setStatus("Saving…");
    const id = setTimeout(save, 280);
    window.addEventListener("pagehide", save);
    return () => {
      clearTimeout(id);
      window.removeEventListener("pagehide", save);
    };
  }, [files]);
  useEffect(() => {
    if (!live) return;
    const id = setTimeout(() => setSrc(preview(files)), 450);
    return () => clearTimeout(id);
  }, [files, live]);
  useEffect(() => {
    const receive = (e: MessageEvent) => {
      if (
        frame.current &&
        e.source === frame.current.contentWindow &&
        typeof e.data?.studio === "string"
      )
        setLogs((old) => [...old.slice(-99), e.data.studio.slice(0, 2000)]);
    };
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, []);
  function open(name: string, line?: number) {
    setTabs((old) => (old.includes(name) ? old : [...old, name]));
    setPath(name);
    setModal("");
    if (innerWidth <= 1050) setPanel("");
    if (innerWidth <= 760) setShow(false);
    if (line)
      requestAnimationFrame(() => {
        const view = editor.current;
        if (!view) return;
        view.dispatch({
          selection: { anchor: view.state.doc.line(line).from },
          scrollIntoView: true,
        });
        view.focus();
      });
  }
  function close(name: string) {
    const rest = tabs.filter((t) => t !== name);
    setTabs(rest);
    if (path === name) setPath(rest[rest.length - 1] || "");
  }
  function dialog(name: string) {
    filter("");
    setModal(name);
  }
  function toggle(name: string) {
    setPanel(panel === name ? "" : name);
  }
  function change(name: string, value: string) {
    setFiles((old) => ({ ...old, [name]: value }));
  }
  function add(name: string, value = "") {
    name = name.trim();
    if (
      !/^[\w.-][\w. -]*$/.test(name) ||
      name === "." ||
      name === ".." ||
      name === "__proto__" ||
      Object.prototype.hasOwnProperty.call(files, name)
    ) {
      toast.error(
        "Use a unique filename without folders or special characters.",
      );
      return;
    }
    change(name, value);
    open(name);
  }
  async function download() {
    const { zipSync, strToU8 } = await import("fflate");
    const zip = zipSync(
      Object.fromEntries(
        Object.entries(files).map(([k, v]) => [k, strToU8(v)]),
      ),
    );
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([new Uint8Array(zip)], { type: "application/zip" }),
    );
    a.download = "workspace.zip";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (!(e.metaKey || e.ctrlKey)) return;
      const key = e.key.toLowerCase();
      if (!["s", "p", "enter", "`"].includes(key)) return;
      e.preventDefault();
      if (key === "s") {
        if (save()) toast.success("Saved locally");
      }
      if (key === "p") dialog("Quick open");
      if (key === "enter") run();
      if (key === "`") setConsole((v) => !v);
    }
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  });
  useEffect(() => {
    const current = document.querySelector(".studio .selected");
    current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [path]);
  const names = Object.keys(files);
  const matches = names.filter((n) =>
    n.toLowerCase().includes(query.toLowerCase()),
  );
  const results =
    panel === "Search" && search
      ? names
          .flatMap((name) =>
            files[name]
              .split("\n")
              .flatMap((line, i) =>
                line.toLowerCase().includes(search.toLowerCase())
                  ? [{ name, line, i }]
                  : [],
              ),
          )
          .slice(0, 100)
      : [];
  return (
    <div
      className="studio"
      style={{ "--font": size + "px" } as React.CSSProperties}
    >
      <header>
        <Link to="/" className="brand" onClick={() => save()}>
          <SquareTerminal size={25} />
          Resurrect<span>CI</span>
        </Link>
        <button className="quick" onClick={() => dialog("Quick open")}>
          <Search />
          Quick open<kbd>Ctrl P</kbd>
        </button>
          <a href="/cloud/dashboard" title="Copy to CloudOne" onClick={event=>{if(!save())event.preventDefault()}}><CloudUpload/><span>CloudOne</span></a>
        <div className="tools">
          <Link
            to="/github-ide"
            onClick={() => save()}
            title="Open GitHub editor"
          >
            <Github /> <span>GitHub</span>
          </Link>
          <button title="Export ZIP" onClick={download}>
            <Download />
          </button>
          <button
            title="Toggle preview"
            className={show ? "on" : ""}
            onClick={() => {
              setShow(!show);
              setFull(false);
              setPanel(innerWidth <= 760 ? "" : panel);
            }}
          >
            <PanelRight />
          </button>
          <button
            className="run"
            title="Run preview (Ctrl Enter)"
            onClick={run}
          >
            <Play fill="currentColor" />
            Run
          </button>
        </div>
      </header>
      <div className="work">
        <nav>
          {(
            [
              ["Files", Explorer],
              ["Search", Search],
              ["Settings", Settings2],
            ] as const
          ).map(([name, Icon]) => (
            <button
              key={name}
              title={name}
              className={panel === name ? "on" : ""}
              onClick={() => toggle(name)}
            >
              <Icon />
            </button>
          ))}
          <button
            title="Toggle console"
            className={consoleOpen ? "on" : ""}
            onClick={() => {
              if (!show) {
                setShow(true);
                setConsole(true);
              } else setConsole(!consoleOpen);
            }}
          >
            <Terminal />
          </button>
        </nav>
        {panel && (
          <aside>
            <div className="bar">
              <strong>{panel}</strong>
              <div className="tools">
                {panel === "Files" && (
                  <>
                    <button
                      title="Import text file"
                      onClick={() => upload.current.click()}
                    >
                      <Upload />
                    </button>
                    <button title="New file" onClick={() => dialog("New file")}>
                      <Plus />
                    </button>
                  </>
                )}
                <button title="Close sidebar" onClick={() => setPanel("")}>
                  <X />
                </button>
              </div>
            </div>
            {panel === "Files" ? (
              <>
                <div className="project">
                  <ChevronDown />
                  <FolderOpen /> Workspace
                </div>
                {names.map((name) => (
                  <div
                    className={"entry " + (path === name ? "active" : "")}
                    key={name}
                  >
                    <button onClick={() => open(name)}>
                      <FileIcon path={name} />
                      {name}
                    </button>
                    {name !== "index.html" && (
                      <button
                        title={"Delete " + name}
                        onClick={() => {
                          if (
                            confirm("Delete " + name + " from local storage?")
                          ) {
                            const next = { ...files };
                            delete next[name];
                            close(name);
                            setFiles(next);
                          }
                        }}
                      >
                        <Trash2 />
                      </button>
                    )}
                  </div>
                ))}
              </>
            ) : panel === "Search" ? (
              <div className="options">
                <input
                  autoFocus
                  placeholder="Search all files"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                {search && (
                  <small>
                    {results.length}
                    {results.length === 100 ? "+" : ""} matches
                  </small>
                )}
                {results.map(({ name, i, line }) => (
                  <button key={name + i} onClick={() => open(name, i + 1)}>
                    <span>
                      {name}:{i + 1}
                    </span>
                    {line.trim()}
                  </button>
                ))}
              </div>
            ) : (
              <div className="options">
                <label>
                  Font size · {size}px
                  <input
                    type="range"
                    min={11}
                    max={22}
                    value={size}
                    onChange={(e) => font(+e.target.value)}
                  />
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={wrap}
                    onChange={() => setWrap(!wrap)}
                  />{" "}
                  Word wrap
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={live}
                    onChange={() => setLive(!live)}
                  />{" "}
                  Live updates
                </label>
                <button onClick={download}>Export ZIP</button>
                <small>
                  Ctrl P · Quick open
                  <br />
                  Ctrl F · Find and replace
                  <br />
                  Ctrl S · Save locally
                  <br />
                  Ctrl Enter · Run preview
                  <br />
                  Ctrl Space · Suggestions
                </small>
              </div>
            )}
          </aside>
        )}
        <section className={"edit " + (show ? "paired" : "")}>
          <div className="tabs">
            {tabs.map((name) => (
              <div key={name} className={path === name ? "selected" : ""}>
                <button onClick={() => open(name)}>
                  <FileIcon path={name} />
                  {name}
                </button>
                <button title={"Close " + name} onClick={() => close(name)}>
                  <X />
                </button>
              </div>
            ))}
            <button title="Create file" onClick={() => dialog("New file")}>
              <Plus />
            </button>
          </div>
          {path && (
            <div className="crumb">
              <span>Workspace</span>
              <ChevronRight />
              {path}
              <div className="tools">
                <button title="Undo" onClick={() => undo(editor.current)}>
                  <Undo2 />
                </button>
                <button title="Redo" onClick={() => redo(editor.current)}>
                  <Redo2 />
                </button>
                <button
                  title="Find and replace"
                  onClick={() => openSearchPanel(editor.current)}
                >
                  <Search />
                </button>
                <button
                  title="Word wrap"
                  className={wrap ? "on" : ""}
                  onClick={() => setWrap(!wrap)}
                >
                  <WrapText />
                </button>
                <button title="Save locally" onClick={() => save()}>
                  <Save />
                </button>
              </div>
            </div>
          )}
          {!path && (
            <button className="empty" onClick={() => dialog("Quick open")}>
              Open a file · Ctrl P
            </button>
          )}
          <CodePane {...{ path, files, editor, change, cursor, wrap }} />
        </section>
        {show && (
          <section className={"preview " + (full ? "full" : "")}>
            <div className="bar">
              <strong>
                <i />
                {live ? "Live preview" : "Preview"}
              </strong>
              <div className="tools">
                <button
                  title="Fit preview"
                  className={!phone ? "on" : ""}
                  onClick={() => setPhone(false)}
                >
                  <Monitor />
                </button>
                <button
                  title="Phone width"
                  className={phone ? "on" : ""}
                  onClick={() => setPhone(true)}
                >
                  <Smartphone />
                </button>
                <button title="Reload preview" onClick={run}>
                  <RotateCw />
                </button>
                <button title="Expand preview" onClick={() => setFull(!full)}>
                  {full ? <Minimize2 /> : <Maximize2 />}
                </button>
                <button
                  title="Close preview"
                  onClick={() => {
                    setShow(false);
                    setFull(false);
                  }}
                >
                  <X />
                </button>
              </div>
            </div>
            <iframe
              key={revision}
              ref={frame}
              title="Project preview"
              sandbox="allow-scripts"
              srcDoc={src}
              style={{ maxWidth: phone ? 320 : "100%" }}
            />
            <div className="bar">
              <button onClick={() => setConsole(!consoleOpen)}>
                <Terminal />
                Console <small>{logs.length}</small>
              </button>
              <div className="tools">
                <button title="Clear console" onClick={() => setLogs([])}>
                  <Trash2 />
                </button>
                <button
                  title="Collapse or expand console"
                  onClick={() => setConsole(!consoleOpen)}
                >
                  {consoleOpen ? <ChevronDown /> : <ChevronRight />}
                </button>
              </div>
            </div>
            {consoleOpen && (
              <div
                className="logs"
                ref={(el) => {
                  if (el) el.scrollTop = el.scrollHeight;
                }}
              >
                {logs.length
                  ? logs.map((log, i) => <div key={i}>{log}</div>)
                  : "Waiting for output…"}
              </div>
            )}
          </section>
        )}
      </div>
      <footer>
        <span>
          {status === "Saved locally" && <Check />}
          {status}
        </span>
        {path && (
          <>
            <span>{pos}</span>
            <span>{language(path)}</span>
          </>
        )}
        <span>UTF-8</span>
      </footer>
      <input
        hidden
        ref={upload}
        type="file"
        accept=".html,.js,.css,.txt,.ts,.md,.json,.tsx,.jsx"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) {
            if (file.size > 500000)
              return toast.error("Choose a text file under 500 KB");
            add(file.name, await file.text());
          }
        }}
      />
      <Dialog open={!!modal} onOpenChange={(v) => !v && setModal("")}>
        <DialogContent>
          <DialogTitle>{modal}</DialogTitle>
          <form
            className="grid gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (modal === "New file") add(query);
              else if (matches.length) open(matches[0]);
            }}
          >
            <input
              autoFocus
              className="rounded bg-muted p-3"
              placeholder={
                modal === "New file" ? "Filename.js" : "Find a file…"
              }
              value={query}
              onChange={(e) => filter(e.target.value)}
            />
            {modal === "New file" ? (
              <button className="rounded bg-primary text-black p-2">
                Create file
              </button>
            ) : (
              matches.map((n) => (
                <button
                  type="button"
                  className="flex gap-2 items-center hover:bg-muted p-2"
                  key={n}
                  onClick={() => open(n)}
                >
                  <FileIcon path={n} />
                  {n}
                </button>
              ))
            )}
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
