// What every picture page offers in the same words: the license badge, the name to copy, the editor and which apps open the file.
import { useEffect, useState } from "react";
import { Check, Copy, PencilLine } from "lucide-react";
import { CopySnippetButton } from "@/components/copy-snippet-button";
import { SavePicture } from "@/components/saved-pictures";
import { deckEditorUrl } from "@/lib/deck-link";
import { countDownload } from "@/lib/analytics";
import { licenseName, pictureRights, rightsLabels, rightsNotes } from "@/lib/picture-rights";

export const PRIMARY = "tap inline-flex min-h-11 items-center gap-2 rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background hover:bg-foreground/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2";
export const SECONDARY = "tap inline-flex min-h-11 items-center gap-2 rounded-md border border-border bg-background px-4 py-2 text-sm font-medium text-foreground hover:border-foreground/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";

const PNG_WIDTH = 2000;
/** The picture as a PNG, which every version of PowerPoint, Keynote and Google Slides can place. A drawing is written large enough for a full slide. */
export async function downloadPng(source: string, name: string, drawing: boolean) {
  const image = new Image();
  image.src = source;
  await image.decode();
  const scale = drawing ? PNG_WIDTH / Math.max(image.naturalWidth, image.naturalHeight) : 1;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.naturalWidth * scale);
  canvas.height = Math.round(image.naturalHeight * scale);
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  const link = document.createElement("a");
  link.href = canvas.toDataURL("image/png");
  link.download = name;
  link.click();
  countDownload(name);
}

export function RightsBadge({ license, licenseUrl, trademarks, note = true }: { license: string; licenseUrl?: string; trademarks?: boolean; note?: boolean }) {
  const rights = pictureRights({ license, trademarks });
  return (
    <div data-rights={rights}>
      <p className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
        <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-medium ${rights === "free" ? "bg-emerald-50 text-emerald-900" : rights === "notice" ? "bg-amber-50 text-amber-900" : "bg-slate-100 text-slate-900"}`}>
          {rights === "free" ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : null}{rightsLabels[rights]}
        </span>
        {licenseUrl ? <a href={licenseUrl} rel="noopener noreferrer" className="text-muted-foreground underline underline-offset-4 hover:text-foreground">{licenseName(license)}</a> : <span className="text-muted-foreground">{licenseName(license)}</span>}
      </p>
      {note ? <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{rightsNotes[rights]}</p> : null}
    </div>
  );
}

/** The name a deck or an agent asks for the picture by. */
export function PictureName({ name, gallery }: { name: string; gallery: string }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3 rounded-md border border-border bg-card py-2 pl-3 pr-2" data-picture-name={name}>
        <code className="min-w-0 truncate font-mono text-sm text-foreground" title={name}>{name}</code>
        <CopySnippetButton snippet={name} dimension={gallery} slug={name} label={`Copy the name ${name}`} text="Copy name" />
      </div>
      <SavePicture name={name} />
    </div>
  );
}

/** Opens the deck in the browser editor. `deck` is called on the click, since it can hold a whole drawing. */
export function OpenInEditor({ deck, className = SECONDARY, label = "Open in editor" }: { deck: () => string; className?: string; label?: string }) {
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const open = async () => {
    const url = await deckEditorUrl(deck()).catch(() => undefined);
    if (url) window.location.assign(url);
    else setFailed(true);
  };
  return (
    <>
      <button type="button" onClick={open} className={className} data-open-editor data-editor-ready={ready ? "true" : undefined}><PencilLine className="h-4 w-4" aria-hidden="true" /> {label}</button>
      {failed ? <span role="status" className="text-sm text-muted-foreground">This picture is too large to hand over. Download it and add it in the editor.</span> : null}
    </>
  );
}

/** The same for an Astro page, which can hand an island text but no function. */
export const OpenInEditorDeck = ({ deck }: { deck: string }) => <OpenInEditor deck={() => deck} />;

const OPENS: Record<string, string> = {
  svg: "SVG: PowerPoint, where it stays sharp and can turn into shapes. PNG: PowerPoint, Keynote and Google Slides.",
  png: "PNG: PowerPoint, Keynote and Google Slides.",
  jpg: "PowerPoint, Keynote and Google Slides.",
  mp4: "PowerPoint and Keynote play the MP4.",
  icon: "SVG: PowerPoint, where it stays sharp and can turn into shapes. PNG: PowerPoint, Keynote and Google Slides.",
};
export function OpensIn({ format }: { format: keyof typeof OPENS }) {
  return <p className="text-sm leading-relaxed text-muted-foreground" data-opens-in><span className="font-medium text-foreground">Opens in</span> {OPENS[format]}</p>;
}

export function CopyRow({ label, snippet, name, gallery, slug }: { label: string; snippet: string; name?: string; gallery: string; slug: string }) {
  return (
    <span className="flex min-h-11 items-center justify-between gap-3 text-sm text-foreground">
      <span className="flex items-center gap-2"><Copy className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />{label}</span>
      <CopySnippetButton snippet={snippet} label={name} dimension={gallery} slug={slug} />
    </span>
  );
}

/** What the pages of our own drawings, clips and photos say under the picture. */
export function PictureFacts({ name, gallery, license, licenseUrl, format }: { name?: string; gallery: string; license: string; licenseUrl: string; format: keyof typeof OPENS }) {
  return (
    <div className={`mb-8 grid items-start gap-6 border-t border-border pt-6 ${name ? "md:grid-cols-3" : "md:grid-cols-2"}`} data-picture-facts>
      <RightsBadge license={license} licenseUrl={licenseUrl} />
      <OpensIn format={format} />
      {name ? <PictureName name={name} gallery={gallery} /> : null}
    </div>
  );
}
