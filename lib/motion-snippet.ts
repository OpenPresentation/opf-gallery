// Portable OPF documents of the motion graphics (build time only: imports the catalogs).
import { galleryBrand as site } from "./gallery-site.mjs";
import { galleryOpfDocument } from "@/lib/opf-snippets";
import { motionScheme, motionUrl, motionVariants, type MotionClip, type MotionGround } from "@/lib/motion";

export function getMotionSnippet(clip: MotionClip, ground: MotionGround): string {
  const { video, still } = clip.files[ground], picture = `${clip.id}-still`;
  const payload = { src: `asset:${clip.id}`, preview: `asset:${picture}`, muted: true, ...(clip.loop ? { loop: true } : {}) };
  const design = { colorScheme: motionScheme, variant: motionVariants[ground] };
  return JSON.stringify(galleryOpfDocument({
    name: `${site.name} — motion/${clip.id}`,
    extras: { assets: { [clip.id]: { src: motionUrl(video), alt: clip.description }, [picture]: { src: motionUrl(still), alt: clip.description } } },
    design,
    // An opener stops on the picture that the next slide has as its background, so the title appears without a cut.
    slides: clip.endsOn
      ? [
          { id: "opener", layout: "image", video: payload, design: { transition: "none", advance: { on: "click-or-time", after: "video" } } },
          { id: "title", layout: "section", title: "Your title here", design: { transition: "none", background: { type: "image", src: `asset:${picture}`, overlay: "none" } } },
        ]
      : [{ id: clip.id, layout: "image", title: clip.name, video: payload }],
  }), null, 2);
}
