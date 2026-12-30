import { Play, Rocket } from "lucide-react";
import { catalogLinks } from "@/src/page-parts/docs";
import { mediaPath, stockGraphics, stockPhotos } from "@/lib/stock-items";
import { picturePath } from "@/lib/libraries";
import maps from "@/data/maps/list.json";
import { SectionHead } from "./section-head";

// /backgrounds counts its ready-made pictures here; the catalog's count is its six style guides.
const count = (href: string) => href === "/backgrounds"
  ? `${stockGraphics.filter((item) => item.kind === "background").length} backgrounds`
  : catalogLinks.find((link) => link.href === href)?.count ?? "";
const graphic = (id: string) => mediaPath(stockGraphics.find((item) => item.id === id)!.file);
const photo = stockPhotos.find((item) => item.id === "reviewing-a-plan") ?? stockPhotos[0];
const salesRegions = (maps as { id: string; hash: string }[]).find((map) => map.id === "sales-regions")!;

// One sample per stock gallery. The map lies in the public picture store (docs/picture-store.md).
const tiles: { name: string; href: string; need: string; src?: string; cover?: boolean; wide?: boolean; icon?: "rocket" | "play" }[] = [
  { name: "Maps", href: "/maps", need: "Sales regions, countries, states and counties.", src: `https://media.opf.gallery/opf-maps/${salesRegions.id}.${salesRegions.hash}.svg`, wide: true },
  { name: "Icons", href: "/icons", need: "One for each point on the slide.", icon: "rocket" },
  { name: "Logos", href: "/logos", need: "Customers, partners and tools.", src: picturePath("svg-logos", "chartjs") },
  { name: "Photos", href: "/photos", need: "People, places and work.", src: mediaPath(photo.files.thumbnail), cover: true },
  { name: "Backgrounds", href: "/backgrounds", need: "A calm start for a title slide.", src: graphic("wave-lines"), cover: true },
  { name: "Graphics", href: "/graphics", need: "A drawing in your deck’s colors.", src: graphic("glass-layers") },
  { name: "Illustrations", href: "/illustrations", need: "Hand-drawn people.", src: picturePath("open-peeps", "standing-with-arms-crossed") },
  { name: "Flags", href: "/flags", need: "Every country, round or rectangular.", src: picturePath("circle-flags", "gb") },
  { name: "Stickers", href: "/stickers", need: "A small picture to mark a point.", src: picturePath("fluent-emoji-3d", "chart-increasing") },
  { name: "Motion graphics", href: "/motion", need: "A short clip that plays on the slide.", icon: "play" },
];

export function StockSection() {
  return (
    <section className="band" id="stock">
      <div className="wrap">
        <SectionHead title="The stock library" meta="Pictures made for slides. Free to use, also in client work. Each page states its license." />
        <div className="stock-grid">
          {tiles.map((tile) => (
            <a key={tile.href} className="stock-tile" href={tile.href}>
              <div className="shot" data-cover={tile.cover ? "" : undefined} data-wide={tile.wide ? "" : undefined}>
                {tile.src && <img src={tile.src} alt="" loading="lazy" decoding="async" />}
                {tile.icon === "rocket" && <Rocket aria-hidden size={56} strokeWidth={1.5} />}
                {tile.icon === "play" && <Play aria-hidden size={56} strokeWidth={1.5} />}
              </div>
              <div className="meta"><span className="name">{tile.name}</span><span className="category">{count(tile.href)}</span></div>
              <p>{tile.need}</p>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
