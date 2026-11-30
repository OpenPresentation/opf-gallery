import { useRef, useState } from "react";
import { useEarlyInput } from "@/components/use-early-input";
import { Check, Copy } from "lucide-react";
import type { SocialPlatformItem } from "@/lib/reference-data";

/** A URL that may wrap after a slash, dot, at-sign or hyphen, so it breaks between parts instead of in the middle of one. */
function BreakableUrl({ value }: { value: string }) {
  return (
    <>
      {value.split(/(?<=[/@.\-:?&=])/).map((part, index) => (
        <span key={index}>
          {part}
          <wbr />
        </span>
      ))}
    </>
  );
}

interface SocialUrlBuilderProps {
  social: SocialPlatformItem;
}

export function SocialUrlBuilder({ social }: SocialUrlBuilderProps) {
  const [handle, setHandle] = useState(social.handleExample ?? "alice-chen");
  const handleInput = useRef<HTMLInputElement>(null);
  useEarlyInput(handleInput, handle, (value) => setHandle(String(value)));
  const [copied, setCopied] = useState(false);
  const pattern = social.profileUrlPattern ?? `${social.baseUrl ?? "https://example.com"}/{handle}`;
  const { prefix, suffix } = splitPattern(pattern);
  const builtUrl = buildSocialUrl(social, handle);

  async function copyUrl() {
    try {
      await navigator.clipboard.writeText(builtUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="rounded-lg border border-border bg-card p-6">
      <label
        htmlFor={`${social.id}-handle-input`}
        className="block text-xs uppercase text-muted-foreground"
      >
        Try a handle
      </label>
      <div className="mt-3 flex flex-col overflow-hidden rounded-md border border-border bg-background font-mono text-sm focus-within:border-accent/40 focus-within:ring-2 focus-within:ring-accent/20 sm:flex-row sm:items-stretch">
        <span className="px-3 pt-2 [overflow-wrap:anywhere] text-xs text-muted-foreground sm:max-w-[45%] sm:truncate sm:py-2 sm:text-sm">
          {prefix}
        </span>
        <input
          id={`${social.id}-handle-input`}
          ref={handleInput}
          type="text"
          value={handle}
          onChange={(event) => setHandle(event.target.value)}
          placeholder="handle"
          spellCheck={false}
          autoCapitalize="none"
          maxLength={140}
          className="min-w-24 flex-1 bg-transparent px-3 py-2 text-foreground sm:px-1 placeholder:text-muted-foreground focus-visible:outline-none"
        />
        {suffix ? (
          <span className="px-3 pb-2 [overflow-wrap:anywhere] text-xs text-muted-foreground sm:max-w-[25%] sm:truncate sm:py-2 sm:text-sm">
            {suffix}
          </span>
        ) : null}
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 rounded-md border border-border bg-background py-1 pl-3 pr-1">
        <p className="min-w-0 flex-1 font-mono [overflow-wrap:anywhere] text-xs text-foreground">
          <BreakableUrl value={builtUrl} />
        </p>
        <button
          type="button"
          onClick={copyUrl}
          className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-md px-3 py-1 text-xs text-accent transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          {copied ? (
            <>
              <Check className="size-3.5" aria-hidden="true" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="size-3.5" aria-hidden="true" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>

      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
        Pattern:{" "}
        <code className="mt-1 block overflow-x-auto whitespace-nowrap rounded bg-background px-1.5 py-1 text-foreground sm:inline sm:whitespace-normal sm:py-0.5">
          {pattern}
        </code>
      </p>
      <p role="status" aria-live="polite" className="sr-only">
        {copied ? "Copied social URL to clipboard." : ""}
      </p>
    </div>
  );
}

export function buildSocialUrl(social: SocialPlatformItem, input: string) {
  const trimmed = input.trim();

  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }

  const pattern = social.profileUrlPattern ?? `${social.baseUrl ?? "https://example.com"}/{handle}`;
  const fallbackHandle = social.handleExample ?? "alice-chen";
  const handle = normalizeHandle(trimmed || fallbackHandle);

  return pattern.replace("{handle}", encodeURI(handle));
}

function splitPattern(pattern: string) {
  const [prefix, suffix = ""] = pattern.split("{handle}");
  return { prefix, suffix };
}

function normalizeHandle(handle: string) {
  return handle.trim().replace(/^@+/, "");
}
