import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowUpFromLine,
  Cloud,
  CodeXml,
  Download,
  Files,
  GitBranch,
  GitPullRequest,
  LayoutDashboard,
  MonitorPlay,
  Play,
  Rocket,
  Save,
  Search,
  Sparkles,
  Square,
  SquareTerminal,
  X,
} from 'lucide-react';
import Brand from '../components/Brand';
import { localProject, browserFiles, writeLocal, exportProject } from '../services/localProject';
import LocalTerminal from '../features/ide/LocalTerminal';
import PreviewPane from '../features/ide/PreviewPane';
import { compile, executeSnippet } from '../features/ide/compiler';
import { useEffect, useState, useCallback, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { projectService } from '../services/projectService';
import { fileService as remoteFiles } from '../services/fileService';
import { authService } from '../services/authService';
import { ExecutionClient } from '../services/executionService';
import { ShellClient } from '../services/shellService';
import type { ExecutionStatus } from '../services/executionService';
import type { ShellStatus } from '../services/shellService';
import type { Project, ProjectFile } from '../types';
import FileExplorer from '../features/ide/FileExplorer';
import EditorTabs, { type OpenTab } from '../features/ide/EditorTabs';
import CodeEditor, { type Location, type Problem } from '../features/ide/CodeEditor';
import type { editor } from 'monaco-editor';
import MenuBar, { type MenuCommand, type Menus } from '../features/ide/MenuBar';
import QuickOpen from '../features/ide/QuickOpen';
import BrowserDebugPreview from '../features/ide/BrowserDebugPreview';
import { makeDebugDocument } from '../features/ide/debugDocument';
import '../features/ide/workbench.css';
import Terminal from '../features/ide/Terminal';
import type { TerminalApi } from '../features/ide/Terminal';
import AIPanel from '../features/ide/AIPanel';
import StatusBar from '../features/ide/StatusBar';
import NewFileDialog from '../features/ide/dialogs/NewFileDialog';
import RenameDialog from '../features/ide/dialogs/RenameDialog';
import DeleteConfirmDialog from '../features/ide/dialogs/DeleteConfirmDialog';

import GitPanel from '../features/ide/GitPanel';

type Dialog =
  | { type: 'newFile'; parentPath?: string }
  | { type: 'newFolder'; parentPath?: string }
  | { type: 'rename'; file: ProjectFile }
  | { type: 'delete'; file: ProjectFile }
  | null;

type SidePanel = 'explorer' | 'git' | null;

export default function IDEPage() {
  const { id: projectId } = useParams<{ id: string }>();
  const [params] = useSearchParams();
  const compiler = params.get('tool') === 'compiler';
  return (
    <ProjectWorkbench
      key={projectId ?? String(compiler)}
      projectId={projectId ?? 'local'}
      compiler={compiler}
    />
  );
}

const panels = ['Terminal', 'Output', 'Debug Console', 'Problems'] as const;
type Panel = (typeof panels)[number];
// Strip ANSI terminal control sequences from the read-only transcripts.
// eslint-disable-next-line no-control-regex
const plainText = (text: string) => text.replace(/\u001b\[[0-?]*[ -/]*[@-~]/g, '').replace(/\r\n?/g, '\n');

function ProjectWorkbench({ projectId, compiler }: { projectId: string; compiler: boolean }) {
  const local = projectId === 'local';
  const [params] = useSearchParams();
  const focusFile = params.get('file');
  const focusLine = Number(params.get('line'));
  const fileService = useMemo(() => (local ? browserFiles() : remoteFiles), [local]);
  const [shellLog, setShellLog] = useState('Browser terminal · Type help for commands.');
  const [web, setWeb] = useState(local && !compiler && innerWidth > 760);
  const [reload, refreshPreview] = useState(0);
  const snippet = useRef<(() => void) | undefined>(undefined);
  useEffect(() => () => snippet.current?.(), []);

  const navigate = useNavigate();

  const [project, setProject] = useState<Project | null>(null);
  const [files, setFiles] = useState<ProjectFile[]>([]);
  const [openTabs, setOpenTabs] = useState<OpenTab[]>([]);
  const [activeFileId, setActiveFileId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [dialog, setDialog] = useState<Dialog>(null);
  const [actionError, setActionError] = useState('');
  const [sidePanel, setSidePanel] = useState<SidePanel>(innerWidth > 910 ? 'explorer' : null);

  const [executionStatus, setExecutionStatus] = useState<ExecutionStatus>('idle');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [terminalVisible, setTerminalVisible] = useState(innerWidth > 740 || compiler);
  const terminalApiRef = useRef<TerminalApi | null>(null);
  const executionClientRef = useRef<ExecutionClient | null>(null);

  const [shellStatus, setShellStatus] = useState<ShellStatus>('disconnected');
  const shellClientRef = useRef<ShellClient | null>(null);
  const shellConnectedRef = useRef(false);

  const [editorInstance, setEditorInstance] = useState<editor.IStandaloneCodeEditor | null>(null);
  const [panel, setPanel] = useState<Panel>(local && !compiler ? 'Output' : 'Terminal');
  const [quickOpen, setQuickOpen] = useState(false);
  const [wordWrap, setWordWrap] = useState(false);
  const [minimap, setMinimap] = useState(false);
  const [aiVisible, setAiVisible] = useState(!local && innerWidth > 1150);
  const [output, setOutput] = useState('');
  const [debugText, setDebugText] = useState('');
  const [input, setInput] = useState('');
  const [debugHtml, setDebugHtml] = useState<string | null>(null);
  const [debugFile, setDebugFile] = useState('');
  const [starting, setStarting] = useState(false);
  const startingRef = useRef(false);
  const alive = useRef(true);
  const browserPort = useRef<MessagePort | null>(null);
  const [markers, setMarkers] = useState<Problem[]>([]);
  const [location, setLocation] = useState<Location | null>(null);
  const problems = markers.filter((m) =>
    openTabs.some((t) => t.file.id === m.fileId && t.file.path === m.path),
  );
  const appendOutput = useCallback(
    (text: string) => setOutput((old) => (old + plainText(text)).slice(-150000)),
    [],
  );
  const debugLine = useCallback(
    (line: string) => setDebugText((old) => (old + line + '\n').slice(-150000)),
    [],
  );
  const logEnd = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = logEnd.current;
    if (el && terminalVisible) el.scrollTop = el.scrollHeight;
  }, [output, debugText, panel, terminalVisible]);

  function showPanel(next: Panel) {
    setPanel(next);
    setTerminalVisible(true);
  }

  const openTab = useCallback((file: ProjectFile) => {
    setOpenTabs((prev) => {
      if (prev.find((t) => t.file.id === file.id)) return prev;
      return [...prev, { file, isDirty: false, editedContent: file.content }];
    });
    setActiveFileId(file.id);
    if (innerWidth <= 910) setSidePanel(null);
  }, []);

  useEffect(() => {
    if (!projectId) return;
    let cancelled = false;
    Promise.all([
      local ? Promise.resolve(localProject) : projectService.getProject(projectId),
      fileService.getFiles(projectId),
    ])
      .then(async ([proj, fileList]) => {
        if (cancelled) return;
        let initial = fileList.filter((f) => !f.isDirectory);
        if (local && compiler && !initial.some((f) => f.path.endsWith('.ts'))) {
          const sample = await fileService.createFile('local', {
            path: 'main.ts',
            content: 'const greeting: string = "Hello, world!"\nconsole.log(greeting)',
          });
          fileList = [...fileList, sample];
          initial = [...initial, sample];
        }
        if (cancelled) return;
        const first =
          initial.find((f) => f.id === focusFile) ??
          (compiler
            ? initial.find((f) => f.path.endsWith('.ts'))
            : initial.find((f) => f.path === 'index.html')) ??
          initial[0];
        setProject(proj);
        setFiles(fileList);
        if (proj.language === 'html' && !compiler && innerWidth > 760) {
          setWeb(true);
          setAiVisible(false);
        }
        if (first) {
          if (first.id === focusFile && Number.isInteger(focusLine) && focusLine > 0)
            setLocation({ fileId: first.id, line: focusLine, column: 1 });
          const defaults = local ? [first, ...initial.filter((f) => f !== first).slice(0, 2)] : [first];
          setOpenTabs(defaults.map((file) => ({ file, isDirty: false, editedContent: file.content })));
          setActiveFileId(first.id);
        }
      })
      .catch((err: Error) => {
        if (err.message === 'Project not found') navigate('/dashboard');
        else setLoadError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, [projectId, fileService, local, compiler, navigate, focusFile, focusLine]);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      executionClientRef.current?.close();
      shellClientRef.current?.disconnect();
    };
  }, []);

  const connectShell = useCallback(async () => {
    if (!projectId || shellConnectedRef.current || shellClientRef.current?.isConnected()) return;
    shellConnectedRef.current = true;
    let token: string;
    try {
      token = await authService.getToken();
    } catch (err) {
      shellConnectedRef.current = false;
      setShellStatus('error');
      appendOutput('Shell: ' + (err as Error).message + '\n');
      return;
    }
    if (!alive.current) return;
    const dims = terminalApiRef.current?.getDimensions() ?? { cols: 120, rows: 30 };
    const client = new ShellClient(
      (data) => terminalApiRef.current?.write(data),
      (status) => {
        setShellStatus(status);
        appendOutput('Shell ' + status + '\n');
        if (status === 'exited' || status === 'error' || status === 'disconnected') {
          shellClientRef.current = null;
          shellConnectedRef.current = false;
        }
      },
    );
    shellClientRef.current = client;
    client.connect(projectId, token, dims.cols, dims.rows);
  }, [projectId, appendOutput]);

  function closeTab(fileId: string) {
    const tab = openTabs.find((t) => t.file.id === fileId);
    if (tab?.isDirty && !window.confirm('Discard unsaved changes to ' + tab.file.path + '?')) return;
    setOpenTabs((prev) => {
      const idx = prev.findIndex((t) => t.file.id === fileId);
      const next = prev.filter((t) => t.file.id !== fileId);
      if (fileId === activeFileId) setActiveFileId(next[Math.min(idx, next.length - 1)]?.file.id ?? null);
      return next;
    });
  }

  function handleEditorChange(content: string) {
    setOpenTabs((prev) =>
      prev.map((t) =>
        t.file.id === activeFileId
          ? { ...t, editedContent: content, isDirty: content !== t.file.content }
          : t,
      ),
    );
  }

  const saveTabs = useCallback(
    async (tabs: OpenTab[]) => {
      setSaving(true);
      try {
        for (const tab of tabs.filter((t) => t.isDirty)) {
          const updated = await fileService.updateContent(tab.file.id, tab.editedContent);
          setFiles((prev) => prev.map((f) => (f.id === updated.id ? updated : f)));
          setOpenTabs((prev) =>
            prev.map((t) =>
              t.file.id === updated.id
                ? { ...t, file: updated, isDirty: t.editedContent !== updated.content }
                : t,
            ),
          );
          appendOutput('Saved ' + updated.path + '\n');
        }
        return true;
      } catch (err) {
        const message = 'Save failed: ' + (err as Error).message;
        setActionError(message);
        appendOutput(message + '\n');
        return false;
      } finally {
        setSaving(false);
      }
    },
    [appendOutput, fileService],
  );

  const handleSave = () => saveTabs(openTabs.filter((t) => t.file.id === activeFileId));

  const refreshFiles = useCallback(async () => {
    if (!projectId) return;
    try {
      const fileList = await fileService.getFiles(projectId);
      setFiles(fileList);
      setOpenTabs((prev) =>
        prev.map((tab) => {
          const updated = fileList.find((f) => f.id === tab.file.id);
          if (!updated || (updated.content === tab.file.content && updated.path === tab.file.path))
            return tab;
          if (!tab.isDirty) return { ...tab, file: updated, editedContent: updated.content };
          return { ...tab, file: updated };
        }),
      );
    } catch {
      /* non-fatal */
    }
  }, [projectId, fileService]);

  const snapshot = useMemo(
    () =>
      files.map((f) => ({
        ...f,
        content: openTabs.find((t) => t.file.id === f.id)?.editedContent ?? f.content,
      })),
    [files, openTabs],
  );
  useEffect(() => {
    if (!local || !openTabs.some((t) => t.isDirty)) return;
    const timer = setTimeout(() => void saveTabs(openTabs), 500);
    return () => clearTimeout(timer);
  }, [local, openTabs, saveTabs]);
  useEffect(() => {
    if (!openTabs.some((t) => t.isDirty)) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [openTabs]);
  async function go(to: string) {
    if (saving || !(await saveTabs(openTabs))) return;
    if (local && to === '/dashboard?import=local') {
      try {
        writeLocal(snapshot);
      } catch {
        setActionError('Could not save to this browser. Export a ZIP to keep your files.');
        return;
      }
    }
    navigate(to);
  }
  const activeTab = openTabs.find((t) => t.file.id === activeFileId) ?? null;
  const isRunning = executionStatus === 'running' || debugHtml !== null;
  const browserEntry = activeTab?.file.path.match(/\.html?$/i)
    ? activeTab.file
    : project?.language === 'html' && !/\.py$/i.test(activeTab?.file.path ?? '')
      ? (files.find((f) => !f.isDirectory && f.path === 'index.html') ??
        files.find((f) => !f.isDirectory && /\.html?$/i.test(f.path)))
      : undefined;
  const scriptEntry =
    activeTab && /\.(?:py|[cm]?[jt]s)$/i.test(activeTab.file.path) ? activeTab.file : undefined;
  const page =
    snapshot.find((f) => f.path === 'index.html') ?? snapshot.find((f) => /\.html?$/i.test(f.path));
  function togglePreview() {
    if (!page) {
      setActionError('Add an HTML file to see a browser preview.');
      return;
    }
    setAiVisible(false);
    setWeb(!web);
  }
  function toggleAI() {
    setWeb(false);
    setAiVisible(!aiVisible);
  }
  async function runFile() {
    if (!activeTab || !editorInstance?.getModel()) return;
    const ts = activeTab.file.path.endsWith('.ts');
    setStarting(true);
    setActionError('');
    showPanel('Output');
    setOutput((ts ? 'Compiling ' : 'Running ') + activeTab.file.path + '…\n');
    try {
      const js = ts ? await compile(editorInstance.getModel()!) : activeTab.editedContent;
      if (!alive.current) return;
      if (ts) appendOutput('Compiled successfully.\n');
      snippet.current?.();
      snippet.current = executeSnippet(js, (line) => appendOutput(line + '\n'));
    } catch (e) {
      appendOutput((e as Error).message + '\n');
    } finally {
      setStarting(false);
    }
  }
  async function launch(debug = false) {
    if (startingRef.current || isRunning || saving) return;
    if (!debug && local && activeTab?.file.path.endsWith('.ts')) return runFile();
    if (!debug && page && (project?.language === 'html' || activeTab?.file.path.endsWith('.html'))) {
      if (!(await saveTabs(openTabs))) return;
      setActionError('');
      setAiVisible(false);
      setWeb(true);
      refreshPreview((v) => v + 1);
      setPanel('Output');
      setOutput('Previewing ' + page.path + '\n');
      return;
    }
    if (local && (!debug || !browserEntry)) {
      setActionError('Save a project to use Docker for server-side code.');
      return;
    }
    if (debug && !browserEntry && !scriptEntry) {
      setActionError('Open an HTML, JavaScript, TypeScript or Python file to debug.');
      return;
    }
    startingRef.current = true;
    setStarting(true);
    try {
      if (!(await saveTabs(openTabs)) || !alive.current) return;
      showPanel(debug ? 'Debug Console' : 'Terminal');
      setPreviewUrl(null);
      if (debug) {
        setDebugText('');
        setInput('');
      }
      if (debug && browserEntry) {
        const snapshot = files.map((f) => ({
          ...f,
          content: openTabs.find((t) => t.file.id === f.id)?.editedContent ?? f.content,
        }));
        const html = snapshot.find((f) => f.id === browserEntry.id)!;
        setDebugHtml(makeDebugDocument(html, snapshot));
        appendOutput('Started browser debugger for ' + html.path + '\n');
        return;
      }
      const file = debug ? scriptEntry?.path : undefined;
      const token = await authService.getToken();
      if (!alive.current) return;
      const term = terminalApiRef.current;
      if (file) {
        debugLine(
          /\.py$/i.test(file)
            ? 'Python debugger: use n to step, p expression to inspect, c to continue.'
            : 'Node debugger: use next to step, exec expression to inspect, cont to continue.',
        );
      } else {
        term?.writeln('\r\n$ Running…');
        term?.focus();
      }
      appendOutput((file ? 'Debugging ' + file : 'Running project') + '\n');
      setDebugFile(file ?? '');
      const client = new ExecutionClient(
        (msg) => {
          if (msg.type === 'output') {
            appendOutput(msg.data);
            if (file) setDebugText((old) => (old + plainText(msg.data)).slice(-150000));
            else terminalApiRef.current?.write(msg.data);
          } else if (msg.type === 'preview') {
            setPreviewUrl(msg.url);
          } else {
            const line = msg.type === 'error' ? msg.message : 'Process exited with code ' + msg.code;
            appendOutput(line + '\n');
            if (file) debugLine(line);
            else terminalApiRef.current?.writeln(line);
          }
        },
        (status) => {
          setExecutionStatus(status);
          if (status !== 'running') {
            setPreviewUrl(null);
            setDebugFile('');
          }
        },
      );
      executionClientRef.current = client;
      const dims = term?.getDimensions() ?? { cols: 80, rows: 24 };
      client.run(projectId, token, dims.cols, dims.rows, file);
    } catch (err) {
      const line = (err as Error).message;
      setActionError(line);
      appendOutput(line + '\n');
      if (debug) debugLine(line);
      setDebugFile('');
    } finally {
      startingRef.current = false;
      if (alive.current) setStarting(false);
    }
  }
  function handleStop() {
    if (debugHtml !== null) {
      setDebugHtml(null);
      debugLine('Browser debug session ended.');
      appendOutput('Browser debugger stopped.\n');
    } else executionClientRef.current?.stop();
  }
  function sendDebugCommand() {
    if (!input.trim()) return;
    if (debugHtml !== null && browserPort.current) {
      debugLine('> ' + input);
      browserPort.current.postMessage(input);
    } else if (debugFile && executionStatus === 'running') {
      executionClientRef.current?.sendInput(input + '\r');
    } else return;
    setInput('');
  }

  const handleTerminalData = useCallback(
    (data: string) => {
      if (executionStatus === 'running' && !debugFile) executionClientRef.current?.sendInput(data);
      else shellClientRef.current?.sendInput(data);
    },
    [executionStatus, debugFile],
  );

  const handleTerminalResize = useCallback((cols: number, rows: number) => {
    executionClientRef.current?.sendResize(cols, rows);
    shellClientRef.current?.sendResize(cols, rows);
  }, []);

  async function handleCreateFile(fullPath: string, isDirectory = false) {
    if (!projectId) return;
    setDialog(null);
    setActionError('');
    try {
      const file = await fileService.createFile(projectId, { path: fullPath, isDirectory });
      setFiles((prev) => [...prev, file]);
      if (!isDirectory) openTab(file);
    } catch (err) {
      setActionError((err as Error).message);
    }
  }

  async function handleRename(file: ProjectFile, newPath: string) {
    setDialog(null);
    setActionError('');
    try {
      const updated = await fileService.renameFile(file.id, newPath);
      if (file.isDirectory) return refreshFiles();
      setFiles((prev) => prev.map((f) => (f.id === updated.id ? updated : f)));
      setOpenTabs((prev) => prev.map((t) => (t.file.id === updated.id ? { ...t, file: updated } : t)));
    } catch (err) {
      setActionError((err as Error).message);
    }
  }

  async function handleDelete(file: ProjectFile) {
    setDialog(null);
    setActionError('');
    try {
      await fileService.deleteFile(file.id);
      setFiles((prev) => prev.filter((f) => f.id !== file.id && !f.path.startsWith(file.path + '/')));
      setOpenTabs((prev) => {
        const remaining = prev.filter(
          (t) => t.file.id !== file.id && !t.file.path.startsWith(file.path + '/'),
        );
        if (!remaining.find((t) => t.file.id === activeFileId))
          setActiveFileId(remaining[remaining.length - 1]?.file.id ?? null);
        return remaining;
      });
    } catch (err) {
      setActionError((err as Error).message);
    }
  }

  const editorCommand = (label: string, id: string, shortcut?: string): MenuCommand => ({
    label,
    shortcut,
    disabled: !editorInstance,
    run: () => {
      editorInstance?.focus();
      editorInstance?.trigger('menu', id, {});
    },
  });
  async function paste() {
    const editor = editorInstance;
    if (!editor) return;
    const model = editor.getModel();
    editor.focus();
    try {
      const text = await navigator.clipboard.readText();
      if (editor.getModel() === model) editor.trigger('keyboard', 'type', { text });
    } catch {
      setActionError('Clipboard access is unavailable. Focus the editor and use Ctrl+V or ⌘V to paste.');
    }
  }
  function switchEditor(offset: number) {
    const current = openTabs.findIndex((t) => t.file.id === activeFileId);
    setActiveFileId(openTabs[(current + offset + openTabs.length) % openTabs.length].file.id);
    editorInstance?.focus();
  }
  const openFile = { label: 'Open File…', shortcut: 'Ctrl+P', run: () => setQuickOpen(true) };
  const launchBlocked = starting || saving || isRunning;
  const menus: Menus = {
    File: [
      { label: 'New File…', run: () => setDialog({ type: 'newFile' }) },
      { label: 'New Folder…', run: () => setDialog({ type: 'newFolder' }) },
      openFile,
      { label: 'Export ZIP', run: () => void exportProject(snapshot) },
      { label: 'Import files…', run: () => picker.current?.click() },
      { label: 'Save', shortcut: 'Ctrl+S', disabled: !activeTab?.isDirty || saving, run: handleSave },
      {
        label: 'Save All',
        disabled: saving || !openTabs.some((t) => t.isDirty),
        run: () => void saveTabs(openTabs),
      },
      { label: 'Close Editor', disabled: !activeTab, run: () => activeTab && closeTab(activeTab.file.id) },
    ],
    Edit: [
      editorCommand('Undo', 'undo', 'Ctrl+Z'),
      editorCommand('Redo', 'redo', 'Ctrl+Y'),
      editorCommand('Cut', 'editor.action.clipboardCutAction', 'Ctrl+X'),
      editorCommand('Copy', 'editor.action.clipboardCopyAction', 'Ctrl+C'),
      { label: 'Paste', shortcut: 'Ctrl+V', run: paste, disabled: !activeTab },
      editorCommand('Find', 'actions.find', 'Ctrl+F'),
      editorCommand('Replace', 'editor.action.startFindReplaceAction', 'Ctrl+H'),
      editorCommand('Toggle Line Comment', 'editor.action.commentLine', 'Ctrl+/'),
    ],
    Selection: [
      editorCommand('Select All', 'editor.action.selectAll', 'Ctrl+A'),
      editorCommand('Select Line', 'expandLineSelection', 'Ctrl+L'),
      editorCommand('Add Next Occurrence', 'editor.action.addSelectionToNextFindMatch', 'Ctrl+D'),
      editorCommand('Expand Selection', 'editor.action.smartSelect.expand'),
      editorCommand('Shrink Selection', 'editor.action.smartSelect.shrink'),
      editorCommand('Copy Line Down', 'editor.action.copyLinesDownAction'),
    ],
    View: [
      { label: 'Explorer', run: () => setSidePanel('explorer') },
      { label: 'Source Control', run: () => setSidePanel('git') },
      {
        label: sidePanel ? 'Hide Side Bar' : 'Show Side Bar',
        shortcut: 'Ctrl+B',
        run: () => setSidePanel(sidePanel ? null : 'explorer'),
      },
      { label: aiVisible ? 'Hide AI Agent' : 'Show AI Agent', run: toggleAI },
      { label: wordWrap ? 'Disable Word Wrap' : 'Enable Word Wrap', run: () => setWordWrap(!wordWrap) },
      { label: minimap ? 'Hide Minimap' : 'Show Minimap', run: () => setMinimap(!minimap) },
      ...panels.map((name) => ({ label: name, run: () => showPanel(name) })),
    ],
    Go: [
      { ...openFile, label: 'Go to File…' },
      editorCommand('Go to Line/Column…', 'editor.action.gotoLine', 'Ctrl+G'),
      editorCommand('Go to Symbol in Editor…', 'editor.action.quickOutline', 'Ctrl+Shift+O'),
      { label: 'Next Editor', disabled: openTabs.length < 2, run: () => switchEditor(1) },
      { label: 'Previous Editor', disabled: openTabs.length < 2, run: () => switchEditor(-1) },
    ],
    Run: [
      {
        label: 'Compile & run active file',
        disabled: starting || !activeTab?.file.path.match(/\.[jt]s$/),
        run: runFile,
      },
      {
        label: 'Start Debugging',
        shortcut: 'F5',
        disabled: launchBlocked || !(scriptEntry || browserEntry),
        run: () => void launch(true),
      },
      {
        label: 'Run Without Debugging',
        shortcut: 'Ctrl+F5',
        disabled: launchBlocked,
        run: () => void launch(),
      },
      { label: 'Stop', shortcut: 'Shift+F5', disabled: !isRunning, run: handleStop },
      { label: 'Show Debug Console', run: () => showPanel('Debug Console') },
    ],
  };

  useEffect(() => {
    function keydown(e: KeyboardEvent) {
      if (e.defaultPrevented || !project || dialog || quickOpen || e.isComposing || e.altKey) return;
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      if (key === 'f5') {
        e.preventDefault();
        if (e.repeat) return;
        if (e.shiftKey) {
          if (isRunning) handleStop();
        } else if (!launchBlocked) void launch(!mod);
      } else if (mod && !e.shiftKey && key === 's') {
        e.preventDefault();
        if (!saving) void handleSave();
      } else if (mod && !e.shiftKey && key === 'p') {
        e.preventDefault();
        setQuickOpen(true);
      } else if (mod && !e.shiftKey && key === 'b') {
        e.preventDefault();
        setSidePanel(sidePanel ? null : 'explorer');
      } else if (mod && key === '`') {
        e.preventDefault();
        if (panel === 'Terminal' && terminalVisible) setTerminalVisible(false);
        else {
          showPanel('Terminal');
          requestAnimationFrame(() => terminalApiRef.current?.focus());
        }
      } else if (mod && e.shiftKey && ['m', 'u', 'y'].includes(key)) {
        e.preventDefault();
        showPanel(key === 'm' ? 'Problems' : key === 'u' ? 'Output' : 'Debug Console');
      }
    }
    window.addEventListener('keydown', keydown, true);
    return () => window.removeEventListener('keydown', keydown, true);
  });
  const picker = useRef<HTMLInputElement>(null);
  async function importFiles(input: HTMLInputElement) {
    const list = Array.from(input.files ?? []);
    input.value = '';
    for (const f of list) {
      try {
        if (f.size > 1024 * 1024) throw new Error('Import text files under 1 MB.');
        const content = await f.text();
        if (content.includes('\0')) throw new Error('Only text files can be imported.');
        const existing = files.find((a) => a.path === f.name);
        if (existing && !confirm('Replace ' + f.name + ' with the imported file?')) continue;
        const file = existing
          ? await fileService.updateContent(existing.id, content)
          : await fileService.createFile(projectId, { path: f.name, content });
        setFiles((prev) => [...prev.filter((a) => a.id !== file.id), file]);
        setOpenTabs((prev) => prev.filter((t) => t.file.id !== file.id));
        openTab(file);
      } catch (e) {
        setActionError((e as Error).message);
      }
    }
  }
  if (loadError) {
    return (
      <div
        className="min-h-screen flex items-center justify-center"
        style={{ background: '#0e0f17', color: '#f48771' }}
      >
        {loadError}
      </div>
    );
  }
  if (!project) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: '#0e0f17' }}>
        <div
          className="w-6 h-6 border-2 border-t-transparent rounded-full animate-spin"
          style={{ borderColor: '#936dff', borderTopColor: 'transparent' }}
        />
      </div>
    );
  }

  return (
    <div className="ide-root flex flex-col overflow-hidden">
      <input hidden multiple type="file" ref={picker} onChange={(e) => void importFiles(e.target)} />
      <header className="ide-top">
        <Brand />
        <MenuBar menus={menus} />
        <button className="ide-title" onClick={() => setQuickOpen(true)} title="Quick open (Ctrl+P)">
          <Search />
          <span>{project.name}</span>
          <kbd>Ctrl P</kbd>
        </button>
        <button className="project-link" title="Projects" onClick={() => go('/dashboard')}>
          <LayoutDashboard /> <span>Projects</span>
        </button>
        <button
          className="project-link publish"
          onClick={() => go(local ? '/dashboard?import=local' : '/deployments/' + projectId)}
        >
          {local ? <Cloud /> : <Rocket />}
          {local ? 'Save to cloud' : 'Deploy'}
        </button>
      </header>
      <div className="flex flex-1 overflow-hidden relative">
        <div className="ide-rail">
          <ActivityIcon
            title="Explorer"
            active={sidePanel === 'explorer'}
            onClick={() => setSidePanel((p) => (p === 'explorer' ? null : 'explorer'))}
          >
            <Files />
          </ActivityIcon>
          <ActivityIcon title="Search project files" active={quickOpen} onClick={() => setQuickOpen(true)}>
            <Search />
          </ActivityIcon>
          <ActivityIcon
            title="Source Control"
            active={sidePanel === 'git'}
            onClick={() => setSidePanel((p) => (p === 'git' ? null : 'git'))}
          >
            <GitBranch />
          </ActivityIcon>
          <ActivityIcon
            title="Checks and pull requests"
            active={false}
            onClick={() => go('/checks' + (local ? '' : '?project=' + projectId))}
          >
            <GitPullRequest />
          </ActivityIcon>
          <ActivityIcon title="AI agent" active={aiVisible} onClick={toggleAI}>
            <Sparkles />
          </ActivityIcon>
          <ActivityIcon title="AWS & SSH" active={false} onClick={() => go('/settings#ssh')}>
            <Cloud />
          </ActivityIcon>
          <div className="flex-1" />
          <ActivityIcon title="Import files" active={false} onClick={() => picker.current?.click()}>
            <ArrowUpFromLine />
          </ActivityIcon>
          <ActivityIcon title="Export ZIP" active={false} onClick={() => exportProject(snapshot)}>
            <Download />
          </ActivityIcon>
        </div>
        {sidePanel === 'explorer' && (
          <div
            className="ide-files flex-shrink-0 overflow-hidden"
            style={{ width: 215, borderRight: '1px solid #14151f' }}
          >
            <FileExplorer
              projectName={project.name}
              files={files}
              activeFileId={activeFileId}
              onFileSelect={openTab}
              onCreateFile={(parentPath) => setDialog({ type: 'newFile', parentPath })}
              onCreateFolder={(parentPath) => setDialog({ type: 'newFolder', parentPath })}
              onDeleteFile={(file) => setDialog({ type: 'delete', file })}
              onRenameFile={(file) => setDialog({ type: 'rename', file })}
            />
          </div>
        )}
        {sidePanel === 'git' && (
          <div
            className="ide-files flex-shrink-0 overflow-hidden"
            style={{ width: 280, borderRight: '1px solid #14151f' }}
          >
            {local ? (
              <div className="ide-invite">
                <GitBranch />
                <h3>Source control</h3>
                <p>
                  Save the workspace to a project to publish a branch, push changes and review pull requests.
                </p>
                <button onClick={() => go('/dashboard?import=local')}>Save to cloud</button>
                <button onClick={() => go('/dashboard?import=github')}>Import from GitHub</button>
              </div>
            ) : (
              <GitPanel projectId={projectId} projectName={project.name} />
            )}
          </div>
        )}

        {/* Editor + Terminal column */}
        <div className="flex-1 min-w-0 flex flex-col overflow-hidden" style={{ background: '#0e0f17' }}>
          {actionError && (
            <div
              className="flex items-center justify-between px-4 py-1.5 flex-shrink-0 text-xs"
              style={{ background: '#5a1d1d', borderBottom: '1px solid #be1100', color: '#f48771' }}
            >
              <span>{actionError}</span>
              <button onClick={() => setActionError('')} style={{ color: '#f48771' }}>
                ✕
              </button>
            </div>
          )}

          <div className="ide-tools">
            <button onClick={handleSave} title="Save (Ctrl+S)" disabled={saving || !activeTab?.isDirty}>
              <Save />
            </button>
            <small>
              {saving
                ? 'Saving…'
                : openTabs.some((t) => t.isDirty)
                  ? 'Unsaved'
                  : local
                    ? 'Saved locally'
                    : 'Saved'}
            </small>
            <div className="flex-1" />
            {isRunning && previewUrl && (
              <a href={previewUrl} target="_blank" rel="noopener noreferrer">
                Open preview
              </a>
            )}
            {activeTab?.file.path.match(/\.[jt]s$/) && (
              <button
                title="Compile and run active file"
                disabled={starting || !editorInstance}
                onClick={runFile}
              >
                <CodeXml />
                <span>Run file</span>
              </button>
            )}
            <button
              title="Toggle Terminal"
              aria-pressed={terminalVisible && panel === 'Terminal'}
              onClick={() =>
                panel === 'Terminal' && terminalVisible ? setTerminalVisible(false) : showPanel('Terminal')
              }
            >
              <SquareTerminal />
            </button>
            <button title="Toggle live preview" aria-pressed={web} onClick={togglePreview}>
              <MonitorPlay />
            </button>
            <button title="AI assistant" aria-pressed={aiVisible} onClick={toggleAI}>
              <Sparkles />
            </button>
            <button
              className="run-code"
              onClick={() => (isRunning ? handleStop() : void launch())}
              disabled={starting || saving}
            >
              {isRunning ? (
                <>
                  <Square /> Stop
                </>
              ) : (
                <>
                  <Play fill="currentColor" />{' '}
                  {local && activeTab?.file.path.endsWith('.ts') ? 'Compile' : 'Run'}
                </>
              )}
            </button>
          </div>
          <EditorTabs
            tabs={openTabs}
            activeFileId={activeFileId}
            onTabSelect={setActiveFileId}
            onTabClose={closeTab}
          />

          <div className={`overflow-hidden ${terminalVisible ? 'flex-[3]' : 'flex-1'} min-h-0`}>
            <CodeEditor
              activeTab={activeTab}
              tabs={openTabs}
              onChange={handleEditorChange}
              onEditor={setEditorInstance}
              onProblems={setMarkers}
              location={location}
              wordWrap={wordWrap}
              minimap={minimap}
            />
          </div>

          {/* Terminal panel */}
          <div
            className="flex flex-col overflow-hidden flex-shrink-0 transition-all"
            style={{
              height: terminalVisible ? undefined : 0,
              flex: terminalVisible ? '0 0 220px' : undefined,
              minHeight: terminalVisible ? 140 : 0,
              maxHeight: terminalVisible ? '45vh' : 0,
              borderTop: terminalVisible ? '1px solid #2b2c3d' : 'none',
            }}
          >
            <div
              className="flex items-center flex-shrink-0 px-3"
              style={{ height: 30, background: '#0e0f17' }}
            >
              <div className="flex items-center gap-0 flex-1 h-full overflow-x-auto">
                {panels.map((name) => (
                  <button
                    key={name}
                    type="button"
                    aria-pressed={panel === name}
                    className="px-2 h-full text-[11px] uppercase tracking-wide whitespace-nowrap"
                    style={{
                      color: panel === name ? '#eee' : '#aaa',
                      borderBottom: panel === name ? '1px solid #eee' : undefined,
                    }}
                    onClick={() => showPanel(name)}
                  >
                    {name}
                    {name === 'Problems' && problems.length ? ' (' + problems.length + ')' : ''}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 ml-2">
                {isRunning && (
                  <span className="flex items-center gap-1 text-xs" style={{ color: '#89d185' }}>
                    <span
                      className="w-1.5 h-1.5 rounded-full animate-pulse"
                      style={{ background: '#89d185' }}
                    />
                    Running
                  </span>
                )}
                {!isRunning && shellStatus === 'ready' && (
                  <span className="flex items-center gap-1 text-xs" style={{ color: '#75beff' }}>
                    <span className="w-1.5 h-1.5 rounded-full" style={{ background: '#75beff' }} />
                    Shell
                  </span>
                )}
                {!local &&
                  panel === 'Terminal' &&
                  !isRunning &&
                  (shellStatus === 'disconnected' || shellStatus === 'exited' || shellStatus === 'error') && (
                    <button onClick={connectShell} className="text-xs" style={{ color: '#75beff' }}>
                      ↺ Connect
                    </button>
                  )}
                <button
                  disabled={panel === 'Problems'}
                  onClick={() => {
                    if (panel === 'Terminal') {
                      terminalApiRef.current?.clear();
                      setShellLog('');
                    }
                    if (panel === 'Output') setOutput('');
                    if (panel === 'Debug Console') setDebugText('');
                  }}
                  title={'Clear ' + panel}
                  className="text-xs px-1"
                  style={{ color: '#9496ac' }}
                  onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.color = '#c6c8da')}
                  onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.color = '#9496ac')}
                >
                  ⊘
                </button>
                <button
                  onClick={() => setTerminalVisible(false)}
                  title="Close"
                  className="text-xs"
                  style={{ color: '#9496ac' }}
                  onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.color = '#c6c8da')}
                  onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.color = '#9496ac')}
                >
                  ✕
                </button>
              </div>
            </div>

            <div
              className="flex-1 overflow-hidden"
              style={{
                display: panel === 'Terminal' ? undefined : 'none',
                background: '#0e0f17',
                padding: '2px 4px 2px 12px',
              }}
            >
              {local ? (
                <LocalTerminal
                  files={snapshot}
                  run={() => void launch()}
                  open={openTab}
                  log={shellLog}
                  setLog={setShellLog}
                />
              ) : (
                <Terminal
                  onReady={(api) => {
                    terminalApiRef.current = api;
                    void connectShell();
                  }}
                  onData={handleTerminalData}
                  onResize={handleTerminalResize}
                />
              )}
            </div>
            {panel === 'Output' && (
              <div className="ide-panel-content" ref={logEnd} aria-label="Run output">
                <pre>{output || 'Project and runner output will appear here.'}</pre>
              </div>
            )}
            {panel === 'Problems' && (
              <div className="ide-panel-content">
                {problems.length
                  ? problems.map((p, i) => (
                      <button
                        key={i}
                        className="ide-problem"
                        onClick={() => {
                          setActiveFileId(p.fileId);
                          setLocation({ ...p });
                        }}
                      >
                        <span style={{ color: p.severity === 'Error' ? '#f48771' : '#e5c07b' }}>
                          {p.severity}
                        </span>{' '}
                        {p.message} — {p.path}:{p.line}:{p.column}
                      </button>
                    ))
                  : 'No diagnostics reported for open files.'}
              </div>
            )}
            <div style={{ display: panel === 'Debug Console' ? 'flex' : 'none', flex: 1, minHeight: 0 }}>
              <div className="flex flex-col min-w-0 flex-1">
                <div className="ide-panel-content" ref={panel === 'Debug Console' ? logEnd : undefined}>
                  <pre>{debugText || 'Choose Run → Start Debugging to inspect a project file.'}</pre>
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    sendDebugCommand();
                  }}
                >
                  <input
                    className="ide-debug-input"
                    aria-label="Debug console input"
                    disabled={!debugHtml && !debugFile}
                    placeholder={
                      debugHtml
                        ? 'Evaluate a JavaScript expression…'
                        : debugFile
                          ? 'Enter a debugger command…'
                          : 'No active debug session'
                    }
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                  />
                </form>
              </div>
              {debugHtml !== null && (
                <BrowserDebugPreview html={debugHtml} portRef={browserPort} onLine={debugLine} />
              )}
            </div>
          </div>
        </div>

        {web && page && (
          <PreviewPane
            entry={page}
            files={snapshot}
            refresh={reload}
            close={() => setWeb(false)}
            onLine={appendOutput}
          />
        )}
        <aside className="ide-assistant" hidden={!aiVisible}>
          <button className="close-agent" title="Close assistant" onClick={() => setAiVisible(false)}>
            <X size={16} />
          </button>
          {local ? (
            <div className="ide-invite">
              <Sparkles />
              <h3>AI assistant</h3>
              <p>Save your project to ask about files, suggest fixes and review changes.</p>
              <button onClick={() => go('/dashboard?import=local')}>Save to cloud</button>
              <Link to="/#review">See a review example</Link>
            </div>
          ) : (
            <AIPanel
              projectId={projectId}
              activeFile={activeTab?.file ?? null}
              onFilesChanged={refreshFiles}
            />
          )}
        </aside>
      </div>
      <StatusBar
        local={local}
        activeTab={activeTab}
        saving={saving}
        shellStatus={shellStatus}
        executionStatus={executionStatus}
        projectName={project.name}
      />

      {quickOpen && (
        <QuickOpen
          files={files}
          onClose={() => {
            setQuickOpen(false);
            editorInstance?.focus();
          }}
          onOpen={(file) => {
            openTab(file);
            setQuickOpen(false);
            requestAnimationFrame(() => editorInstance?.focus());
          }}
        />
      )}

      {dialog?.type === 'newFile' && (
        <NewFileDialog
          parentPath={dialog.parentPath}
          isFolder={false}
          onConfirm={(p) => handleCreateFile(p, false)}
          onCancel={() => setDialog(null)}
        />
      )}
      {dialog?.type === 'newFolder' && (
        <NewFileDialog
          parentPath={dialog.parentPath}
          isFolder={true}
          onConfirm={(p) => handleCreateFile(p, true)}
          onCancel={() => setDialog(null)}
        />
      )}
      {dialog?.type === 'rename' && (
        <RenameDialog
          file={dialog.file}
          onConfirm={(newPath) => handleRename(dialog.file, newPath)}
          onCancel={() => setDialog(null)}
        />
      )}
      {dialog?.type === 'delete' && (
        <DeleteConfirmDialog
          file={dialog.file}
          onConfirm={() => handleDelete(dialog.file)}
          onCancel={() => setDialog(null)}
        />
      )}
    </div>
  );
}

// ── Small UI components ───────────────────────────────────────────────────────

function ActivityIcon({
  title,
  active,
  onClick,
  children,
}: {
  title: string;
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      title={title}
      aria-pressed={active}
      onClick={onClick}
      className="flex items-center justify-center"
      style={{
        width: 48,
        height: 48,
        color: active ? '#ffffff' : '#9496ac',
        borderLeft: active ? '2px solid #ffffff' : '2px solid transparent',
        background: 'transparent',
      }}
      onMouseEnter={(e) => {
        if (!active) (e.currentTarget as HTMLElement).style.color = '#c6c8da';
      }}
      onMouseLeave={(e) => {
        if (!active) (e.currentTarget as HTMLElement).style.color = '#9496ac';
      }}
    >
      {children}
    </button>
  );
}
