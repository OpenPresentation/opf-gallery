import { useEffect, useState } from "react";
import { Bookmark } from "lucide-react";
import { CopySnippetButton } from "@/components/copy-snippet-button";
import type { FoundPicture } from "@/lib/picture-search";
import { toggleSaved, useSavedPictures } from "@/lib/saved-pictures";

const SMALL = "tap inline-flex shrink-0 items-center gap-1.5 rounded-md border border-border bg-background px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground hover:border-foreground/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background";

/** Keeps the picture on the visitor's own list at /saved. */
export function SavePicture({ name }: { name: string }) {
  const saved = useSavedPictures(), on = saved.includes(name);
  const [failed, setFailed] = useState(false);
  return (
    <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1" data-save-picture>
      <button type="button" aria-pressed={on} aria-label={`Save ${name}`} className={SMALL} onClick={() => setFailed(!toggleSaved(name))}>
        <Bookmark className={`h-3.5 w-3.5 ${on ? "fill-current text-accent" : ""}`} aria-hidden="true" /> {on ? "Saved" : "Save"}
      </button>
      {on ? <a href="/saved" className="text-xs text-accent underline underline-offset-4">See all {saved.length}</a> : null}
      {failed ? <span role="status" className="text-xs text-muted-foreground">Your browser doesn't let this site save.</span> : null}
    </span>
  );
}

export function SavedPictures() {
  const names = useSavedPictures(), asked = names.join(",");
  const [found, setFound] = useState<Map<string, FoundPicture>>(new Map());
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  useEffect(() => {
    const missing = asked.split(",").filter((name) => name && !found.has(name));
    if (!missing.length) { setState("ready"); return; }
    let current = true;
    fetch(`/api/pictures?names=${encodeURIComponent(missing.join(","))}`).then((response) => (response.ok ? response.json() : Promise.reject())).then(({ pictures }: { pictures: FoundPicture[] }) => {
      if (!current) return;
      setFound((known) => new Map([...known, ...pictures.map((picture) => [picture.name!, picture] as const)]));
      setState("ready");
    }).catch(() => { if (current) setState("failed"); });
    return () => { current = false; };
    // `found` only grows from here, so it starts no new request.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asked]);
  if (state === "loading") return <p role="status" className="text-muted-foreground">Loading…</p>;
  if (!names.length) return <p className="text-muted-foreground">Nothing saved yet. Press Save on a <a href="/graphics" className="text-accent underline underline-offset-4">picture's page</a> to keep it here.</p>;
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center gap-4 text-sm">
        <p role="status">{names.length === 1 ? "1 picture" : `${names.length} pictures`}</p>
        <CopySnippetButton snippet={names.join("\n")} dimension="saved" slug="names" label="Copy the names of all saved pictures" text="Copy all names" />
        {state === "failed" ? <p role="status">The pictures could not be loaded. Reload the page to try again.</p> : null}
      </div>
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5" data-saved-pictures>
        {names.map((name) => {
          const picture = found.get(name);
          return (
            <li key={name} className="flex min-w-0 flex-col rounded-lg border border-border bg-card p-3" data-saved={name}>
              {picture ? <a href={new URL(picture.page).pathname} className="block"><img src={local(picture.file)} alt="" loading="lazy" className={`aspect-[4/3] w-full rounded bg-white ${picture.gallery === "photos" ? "object-cover" : "object-contain p-4"}`} /></a> : <div className="aspect-[4/3] w-full rounded bg-background" />}
              <p className="mt-3 truncate text-sm font-medium">{picture ? <a href={new URL(picture.page).pathname} className="hover:underline">{picture.title}</a> : name}</p>
              <p className="mb-3 truncate text-xs text-muted-foreground">{picture ? picture.use : state === "ready" ? "No longer in the gallery" : ""}</p>
              <button type="button" aria-label={`Remove ${picture?.title ?? name}`} className={`${SMALL} mt-auto self-start`} onClick={() => toggleSaved(name)}>Remove</button>
            </li>
          );
        })}
      </ul>
    </>
  );
}
/** A file of this site is loaded from the site itself, also in a preview. */
const local = (file: string) => { const url = new URL(file); return url.hostname === "opf.gallery" ? url.pathname : file; };
