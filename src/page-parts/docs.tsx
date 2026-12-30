import {
  audienceItems, chartItems, colorPalettes,
  contentBlockItems, diagramItems, fontSchemes, headerFooterItems, imageTreatmentItems, languageItems,
  layouts, narrativeItems, purposeItems, socialPlatformItems, themeItems, toneItems,
} from "@/lib/reference-data";
import { iconSets, totalIconCount, shapeReferenceItems } from "@/lib/browser-reference-data";

import { librariesOf, pictureGalleries } from "@/lib/libraries";
import { stockGraphics, stockPhotos } from "@/lib/stock-items";
import kitData from "@/data/kits.json";
import { starterDecks } from "@/lib/starter-decks";
import { infographicCount } from "@/lib/infographics";
import { motionClips } from "@/lib/motion";

type Cell = {
  count: string;
  title: string;
  desc: string;
  href: string;
};

export const catalogLinks: Cell[] = [
  { count: `${starterDecks.length} decks`, title: "Decks", desc: "Start from a finished pitch, review or plan.", href: "/decks" },
  { count: `${kitData.items.length} kits`, title: "Kits", desc: "Take pictures and a template that match.", href: "/kits" },
  { count: `${infographicCount} designs`, title: "Infographics", desc: "Show a timeline, a process or a funnel.", href: "/infographics" },
  { count: `${layouts.length} layouts`, title: "Layouts", desc: "Arrange text, images and data.", href: "/layouts" },
  { count: `${colorPalettes.length} schemes`, title: "Color schemes", desc: "Choose a palette and check contrast.", href: "/colors" },
  { count: `${fontSchemes.length} schemes`, title: "Font schemes", desc: "Pair headings with readable body text.", href: "/font-schemes" },
  { count: `${themeItems.length} themes`, title: "Themes", desc: "Keep the whole deck consistent.", href: "/themes" },
  { count: `${narrativeItems.length} arcs`, title: "Narratives", desc: "Turn a pitch or update into an outline.", href: "/narratives" },
  { count: `${chartItems.length} presets`, title: "Charts", desc: "Show a trend, a comparison or a breakdown.", href: "/charts" },
  { count: `${audienceItems.length} profiles`, title: "Audiences", desc: "Match the detail to the people in the room.", href: "/audiences" },
  { count: `${toneItems.length} tones`, title: "Tones", desc: "Compare different ways to make a point.", href: "/tones" },
  { count: `${purposeItems.length} purposes`, title: "Purposes", desc: "Decide what you want people to do next.", href: "/purposes" },
  { count: `${contentBlockItems.length} blocks`, title: "Content blocks", desc: "Reuse a timeline, quote or group of metrics.", href: "/blocks" },
  { count: `${imageTreatmentItems.length} treatments`, title: "Image treatments", desc: "Crop a photo or add a caption.", href: "/image-treatments" },
  { count: `${stockGraphics.filter((item) => item.kind === "background").length} backgrounds`, title: "Backgrounds", desc: "Set the scene behind your content.", href: "/backgrounds" },
  { count: `${headerFooterItems.length} patterns`, title: "Headers & footers", desc: "Add dates, logos or slide numbers.", href: "/headers-footers" },
  { count: `${languageItems.length} records`, title: "Languages", desc: "Find a language tag and suggested fonts.", href: "/languages" },
  { count: `${socialPlatformItems.length} platforms`, title: "Social platforms", desc: "Add a speaker’s profile links.", href: "/socials" },
  { count: `${diagramItems.length} families`, title: "Diagrams", desc: "Draw a process in your deck’s colors.", href: "/diagrams" },
  { count: `${totalIconCount.toLocaleString("en-US")} icons · ${iconSets.length} sets`, title: "Icons", desc: "Find an icon and copy its name.", href: "/icons" },
  { count: `${shapeReferenceItems.length} presets`, title: "Shapes", desc: "Choose an editable PowerPoint shape.", href: "/shapes" },
  { count: `${stockPhotos.length} photos`, title: "Photos", desc: "Download a free photo for your slide.", href: "/photos" },
  { count: `${stockGraphics.filter((item) => item.kind !== "background").length} designs`, title: "Graphics", desc: "Add a free SVG in your deck’s colors.", href: "/graphics" },
  { count: `${motionClips.length} clips`, title: "Motion graphics", desc: "Play a short clip on your slide.", href: "/motion" },
  ...pictureGalleries.map((gallery) => ({ count: `${librariesOf(gallery).reduce((sum, library) => sum + library.count, 0).toLocaleString("en-US")} ${gallery.noun}s`, title: gallery.name, desc: gallery.intro.split(". ")[0] + (gallery.intro.includes(". ") ? "." : ""), href: `/${gallery.slug}` })),
];
