import type { Files } from "./starter";

// This function is serialized into the opaque-origin preview frame.
function capture() {
  function send(...args: unknown[]) {
    const line = args
      .map((value) => {
        try {
          return typeof value === "object"
            ? JSON.stringify(value)
            : String(value);
        } catch {
          return "[object]";
        }
      })
      .join(" ");
    parent.postMessage({ studio: line.slice(0, 2000) }, "*");
  }
  console.log = console.warn = console.error = console.info = send;
  window.onerror = (message) => send("Error:", message);
  window.onunhandledrejection = (e) => send("Error:", e.reason);
}

export function preview(files: Files) {
  const doc = new DOMParser().parseFromString(files["index.html"], "text/html");
  for (const node of doc.querySelectorAll(
    'script[src],link[rel="stylesheet"][href]',
  )) {
    const script = node.tagName === "SCRIPT";
    const attr = script ? "src" : "href";
    const name = node.getAttribute(attr).replace(/^\.?(\/)/, "");
    if (!Object.prototype.hasOwnProperty.call(files, name)) continue;
    node.setAttribute(
      attr,
      "data:" +
        (script ? "text/javascript" : "text/css") +
        ";charset=utf-8," +
        encodeURIComponent(files[name]),
    );
  }
  const policy = doc.createElement("meta");
  policy.httpEquiv = "Content-Security-Policy";
  policy.content =
    "default-src 'none'; script-src 'unsafe-inline' data:; style-src 'unsafe-inline' data:; img-src data: blob:; base-uri 'none'; form-action 'none'";
  const bridge = doc.createElement("script");
  bridge.textContent = "(" + capture.toString() + ")()";
  doc.head.prepend(policy, bridge);
  return "<!doctype html>" + doc.documentElement.outerHTML;
}
