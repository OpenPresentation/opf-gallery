import { useEffect, useRef, useState } from "react";
import { useEarlyInput } from "@/components/use-early-input";
import { CopySnippetButton } from "@/components/copy-snippet-button";
import { LayoutRegions } from "@/components/layout-regions";
import { MAX_HASH_IMPORT_BYTES } from "@/lib/editor-hash-import";
import type { RegionTree } from "@/lib/region-tree";

export type LayoutExplorerItem = {
  id: string;
  title: string;
  description: string;
  document: unknown;
  preview: string;
  regions?: {
    name: string;
    x: number;
    y: number;
    width: number;
    height: number;
  }[];
  notice?: string;
};

function compactDocument(value: Record<string, unknown>) {
  const catalogs = value.catalogs as
    | Record<string, Record<string, unknown>>
    | undefined;
  return {
    ...value,
    ...(catalogs
      ? {
          catalogs: {
            ...catalogs,
            ...(catalogs.default?.source
              ? { default: { source: catalogs.default.source } }
              : {}),
          },
        }
      : {}),
  };
}

/** Short arrays of strings (a region's `accepts`, a list of tags) read better on one line than as one row per item. */
function isInlineStrings(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every((item) => typeof item === "string") &&
    value.join(", ").length <= 48
  );
}

function JsonNode({
  value,
  name,
  comma = false,
}: {
  value: unknown;
  name?: string;
  comma?: boolean;
}) {
  const prefix = name === undefined ? "" : `${JSON.stringify(name)}: `;
  if (isInlineStrings(value))
    return (
      <div className="whitespace-pre sm:whitespace-pre-wrap sm:break-words">
        {prefix}[{value.map((item) => JSON.stringify(item)).join(", ")}]
        {comma ? "," : ""}
      </div>
    );
  if (value === null || typeof value !== "object")
    return (
      <div className="whitespace-pre sm:whitespace-pre-wrap sm:break-words">
        {prefix}
        {JSON.stringify(value)}
        {comma ? "," : ""}
      </div>
    );
  const array = Array.isArray(value),
    entries = array
      ? value.map((child, index) => [String(index), child] as const)
      : Object.entries(value);
  return (
    <details open={name !== "design" && name !== "catalogs"} className="my-1">
      <summary className="cursor-pointer whitespace-nowrap rounded px-1 !py-1.5 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
        {prefix}
        {array ? "[" : "{"}
        <span className="ml-2 font-sans text-[10px] text-muted-foreground">
          {entries.length} {array ? (entries.length === 1 ? "item" : "items") : entries.length === 1 ? "key" : "keys"}
        </span>
      </summary>
      <div className="ml-2 border-l border-border pl-2 sm:ml-4 sm:pl-3">
        {entries.map(([key, child], index) => (
          <JsonNode
            key={key}
            name={array ? undefined : key}
            value={child}
            comma={index < entries.length - 1}
          />
        ))}
      </div>
      <div className="px-1">
        {array ? "]" : "}"}
        {comma ? "," : ""}
      </div>
    </details>
  );
}

export function LayoutExplorer({
  item,
  tree,
}: {
  item: LayoutExplorerItem;
  tree: RegionTree;
}) {
  const [portable, setPortable] = useState(false);
  const [showRegions, setShowRegions] = useState(false);
  const regionsToggle = useRef<HTMLInputElement>(null);
  useEarlyInput(regionsToggle, showRegions, (value) => setShowRegions(value === true));
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // True once the island has hydrated and the editor button has its click handler; exposed as data-editor-ready.
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const document = item.document as Record<string, unknown>;
  const selected = portable ? document : compactDocument(document);
  const complete = JSON.stringify(document, null, 2);

  async function openEditor() {
    setOpening(true);
    setError(null);
    try {
      const bytes = new TextEncoder().encode(complete);
      if (bytes.length > MAX_HASH_IMPORT_BYTES)
        throw new Error(
          "This example exceeds the editor link limit. Copy its complete OPF instead.",
        );
      const stream = new Blob([bytes])
        .stream()
        .pipeThrough(new CompressionStream("gzip"));
      const compressed = new Uint8Array(
        await new Response(stream).arrayBuffer(),
      );
      let binary = "";
      for (const byte of compressed) binary += String.fromCharCode(byte);
      const encoded = btoa(binary)
        .replace(/\+/g, "-")
        .replace(/\//g, "_")
        .replace(/=+$/, "");
      window.location.assign(`/editor#opf=${encoded}`);
    } catch {
      setError(
        "The editor link could not be prepared. Copy the complete portable OPF and open it in the visual editor.",
      );
      setOpening(false);
    }
  }

  return (
    <section
      className="border-t border-border pt-8"
      aria-labelledby="layout-explorer-heading"
    >
      <div className="mb-6 max-w-3xl">
        <p className="text-xs uppercase tracking-widest text-accent">
          Preview + source
        </p>
        <h2
          id="layout-explorer-heading"
          className="mt-2 scroll-mt-24 font-display text-2xl text-foreground"
        >
          Explore this layout
        </h2>
        <p className="mt-3 leading-relaxed text-muted-foreground">
          {item.description}
        </p>
      </div>
      {item.notice && (
        <p className="mb-5 rounded-lg border border-accent/30 bg-accent/5 p-4 text-sm leading-relaxed text-foreground">
          {item.notice}
        </p>
      )}
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          <div className="relative overflow-hidden rounded-lg border border-border bg-white">
            <img
              src={item.preview}
              alt={`${item.title}: canonical rendered example`}
              width={1280}
              height={720}
              className="block h-auto w-full"
              loading="lazy"
            />
            {showRegions &&
              item.regions?.map((region) => (
                <span
                  key={region.name}
                  className="pointer-events-none absolute border-2 border-dashed border-accent bg-accent/5"
                  style={{
                    left: `${region.x}%`,
                    top: `${region.y}%`,
                    width: `${region.width}%`,
                    height: `${region.height}%`,
                  }}
                >
                  <span className="absolute bottom-1 left-1 rounded bg-background px-1.5 py-0.5 font-mono text-xs text-accent">
                    {region.name}
                  </span>
                </span>
              ))}
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
            <a
              href={item.preview}
              target="_blank"
              rel="noopener noreferrer"
              className="tap underline underline-offset-4"
            >
              Inspect full-size SVG
            </a>
            {!!item.regions?.length && (
              <label className="tap flex cursor-pointer items-center gap-2">
                <input
                  ref={regionsToggle}
                  type="checkbox"
                  checked={showRegions}
                  onChange={(event) => setShowRegions(event.target.checked)}
                  className="accent-accent"
                />
                Show regions
              </label>
            )}
          </div>
          <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
            This prepared preview and the OPF describe the same example. Region
            outlines show measured allocation; toggling them does not change the
            slide.
          </p>
          <button
            type="button"
            disabled={opening}
            onClick={openEditor}
            data-editor-ready={ready ? "true" : undefined}
            className="mt-5 min-h-11 rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background transition-colors hover:bg-foreground/90 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
          >
            {opening
              ? "Preparing editor…"
              : "Open this example in visual editor"}
          </button>
          {error && (
            <p role="alert" className="mt-3 text-sm text-foreground">
              {error}
            </p>
          )}
        </div>
        <div className="min-w-0 rounded-lg border border-border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-3">
            <div
              role="group"
              aria-label="OPF representation"
              className="flex flex-wrap gap-1"
            >
              {[false, true].map((mode) => (
                <button
                  key={String(mode)}
                  type="button"
                  aria-pressed={portable === mode}
                  aria-label={mode ? "Complete portable OPF" : "Compact authoring OPF"}
                  title={mode ? "Complete portable OPF" : "Compact authoring OPF"}
                  onClick={() => setPortable(mode)}
                  className={`min-h-11 whitespace-nowrap rounded px-3 py-1.5 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${portable === mode ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted"}`}
                >
                  {mode ? "Complete" : "Compact"}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">
                Copy complete OPF
              </span>
              <CopySnippetButton
                snippet={complete}
                dimension="layouts"
                slug={item.id}
              />
            </div>
          </div>
          <div className="p-4">
            <p className="mb-3 text-xs leading-relaxed text-muted-foreground">
              {portable
                ? "Inspect every embedded record. Copy always includes the complete portable document."
                : "Inspect compact default-catalog references. Your host must register the matching catalog; source identifies it without fetching over the network. Copy always includes complete embedded records."}
            </p>
            <div
              className="max-h-[38rem] overflow-auto font-mono text-xs leading-relaxed text-foreground"
              aria-label={
                portable
                  ? "Complete portable OPF inspector"
                  : "Compact authoring OPF inspector"
              }
            >
              <JsonNode value={selected} />
            </div>
          </div>
        </div>
      </div>
      <LayoutRegions tree={tree} />
    </section>
  );
}
