import { useEffect, useRef, useState } from "react";
import { decodeOpfHashValue, readOpfHashValue } from "@/lib/editor-hash-import";
import { buildEditorUrl, parseEditorConfig } from "@/lib/opf-links";

export function EditorFrame({ snippet }: { snippet: string | null }) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const loadedSnippet = useRef<string | null>(null);
  const importGeneration = useRef(0);
  const [frameLoad, setFrameLoad] = useState(0);
  const [loadError, setLoadError] = useState(false);
  // A whole deck handed over in the URL fragment (`#opf=`), decoded in the browser.
  const [handoff, setHandoff] = useState<{ text: string; generation: number } | null>(null);
  const payload = snippet ?? handoff?.text ?? null;
  const handoffGeneration = handoff?.generation ?? -1;

  useEffect(() => {
    loadedSnippet.current = null;
  }, [payload]);

  useEffect(() => {
    const readHash = () => {
      const generation = ++importGeneration.current;
      // Cancel the pending input, without changing the document already open in the iframe.
      setHandoff(null);
      setLoadError(false);
      const opf = readOpfHashValue(window.location.hash);
      if (opf) {
        void decodeOpfHashValue(opf).then((text) => {
          if (generation === importGeneration.current && text) setHandoff({ text, generation });
        });
        return;
      }
      const raw = window.location.hash.replace(/^#/, "");
      const config = raw.startsWith("config=")
        ? decodeURIComponent(raw.slice("config=".length))
        : new URLSearchParams(raw).get("config");
      const parsed = parseEditorConfig(config);
      // Item snippets are built from catalog records on the server, so hash
      // deep links hand off to the query-string route and use the same
      // selected-item snippet as the detail page.
      if (parsed) window.location.replace(buildEditorUrl(parsed.dimension, parsed.slug));
    };
    if (snippet) return;
    readHash();
    window.addEventListener("hashchange", readHash);
    return () => {
      importGeneration.current += 1;
      window.removeEventListener("hashchange", readHash);
    };
  }, [snippet]);

  useEffect(() => {
    if (!payload) return;
    const iframe = iframeRef.current;
    const win = iframe?.contentWindow;
    if (!iframe || !win) return;
    const generation = snippet ? importGeneration.current : handoffGeneration;
    const controller = new AbortController();
    setLoadError(false);
    void waitForEditor(win, controller.signal).then((handle) => {
      if (
        controller.signal.aborted ||
        generation !== importGeneration.current ||
        iframe.contentWindow !== win ||
        win.opfEditor !== handle
      ) return;
      if (loadedSnippet.current === payload) return;
      if (!openDeck(handle, payload)) throw new Error("The editor refused the presentation");
      loadedSnippet.current = payload;
    }).catch(() => {
      if (!controller.signal.aborted && generation === importGeneration.current) setLoadError(true);
    });
    return () => controller.abort();
  }, [snippet, payload, handoffGeneration, frameLoad]);

  return (
    <>
      {loadError ? <p role="status">The presentation could not be opened. Reload the editor and try again.</p> : null}
      <iframe
        ref={iframeRef}
        title="OPF visual presentation editor"
        src="/opf-editor/index.html"
        className="min-h-0 w-full flex-1 border-0"
        allow="clipboard-read; clipboard-write; fullscreen"
        onLoad={() => {
          loadedSnippet.current = null;
          setFrameLoad((load) => load + 1);
        }}
      />
    </>
  );
}

/**
 * The editor package's playground exposes its handle as `window.opfEditor` for a same-origin host (the page is served from this origin, so the
 * iframe's window is readable). Only what this page calls is typed here; the full handle is `OpfEditor` in `@openpresentation/opf-editor/workspace`.
 */
interface EditorHandle {
  readonly ready: Promise<unknown>;
  setDocument(document: unknown, options?: { rebase?: boolean }): boolean;
}

declare global {
  interface Window {
    opfEditor?: EditorHandle;
  }
}

/** Resolves with the frame's editor handle once it exists and has mounted; rejects when it does not appear in time or the signal aborts. */
function waitForEditor(win: Window, signal: AbortSignal): Promise<EditorHandle> {
  return new Promise((resolve, reject) => {
    const started = Date.now();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const abort = () => {
      clearTimeout(timer);
      reject(new DOMException("Editor handoff canceled", "AbortError"));
    };
    const tick = () => {
      if (signal.aborted) return;
      let handle: EditorHandle | undefined;
      try {
        handle = win.opfEditor;
      } catch {
        handle = undefined;
      }
      if (handle) {
        signal.removeEventListener("abort", abort);
        // `setDocument` throws before the editor has mounted; `ready` resolves when it has.
        void handle.ready.then(
          () => (signal.aborted ? reject(new DOMException("Editor handoff canceled", "AbortError")) : resolve(handle)),
          reject
        );
        return;
      }
      if (Date.now() - started > 20_000) {
        signal.removeEventListener("abort", abort);
        reject(new Error("Visual editor did not become ready"));
        return;
      }
      timer = setTimeout(tick, 50);
    };
    if (signal.aborted) {
      abort();
      return;
    }
    signal.addEventListener("abort", abort, { once: true });
    tick();
  });
}

/**
 * Opens the deck as the document (one undoable change that is not the person's work: it is not autosaved or warned about until edited).
 * The deck's own `name` is the title in the editor's bar, so no separate rename is needed.
 */
function openDeck(handle: EditorHandle, snippet: string): boolean {
  return handle.setDocument(JSON.parse(snippet), { rebase: true });
}
