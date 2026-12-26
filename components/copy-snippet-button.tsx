import { useCallback, useEffect, useRef, useState } from "react";
import { track } from "@/lib/analytics";
import { Check, Copy } from "lucide-react";

interface CopySnippetButtonProps {
  snippet: string;
  /** Catalog context reported with the copy event, e.g. dimension "layouts", slug "hero-split". */
  dimension?: string;
  slug?: string;
  /** Accessible name of the button; defaults to the OPF config snippet. */
  label?: string;
  /** The word on the button. */
  text?: string;
}

export function CopySnippetButton({ snippet, dimension, slug, label = "Copy OPF config snippet to clipboard", text = "Copy" }: CopySnippetButtonProps) {
  const [copied, setCopied] = useState(false);
  // True once the island has hydrated and the button has its click handler; exposed as data-copy-ready, so a test (or an
  // agent) can wait for it instead of clicking server HTML that does nothing yet. The server HTML is unchanged.
  const [ready, setReady] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setReady(true);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopied(true);
      track("opf_snippet_copy", {
        dimension: dimension ?? null,
        slug: slug ?? null,
        page_path: window.location.pathname,
      });
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }, [snippet, dimension, slug]);

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={label}
      data-copy-ready={ready ? "true" : undefined}
      className="tap inline-flex shrink-0 items-center gap-1.5 rounded-md border border-border bg-background px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground hover:border-foreground/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    >
      {copied ? (
        <>
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
          <span aria-live="polite">Copied</span>
        </>
      ) : (
        <>
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{text}</span>
        </>
      )}
    </button>
  );
}
