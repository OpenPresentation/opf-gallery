// The matched kits (data/kits.json): a theme with a background, graphics and icons of the same look. Build time only.
import { readFileSync } from "node:fs";
import data from "@/data/kits.json";
import { artworkOn, colorArtwork } from "@/lib/artwork-colors.mjs";
import { iconFile, readIcon } from "@/lib/icon-file";
import { getColorBySlug, getFontSchemeBySlug, themeItems } from "@/lib/reference-data";
import { getStarterDeck } from "@/lib/starter-decks";
import { graphicPath, stockGraphics } from "@/lib/stock-items";

const files = new Map<string, string>();
const iconSet = (set: string) => files.get(set) ?? files.set(set, readFileSync(`public/icon-sets/${set}.json`, "utf8")).get(set)!;
const image = (svg: string) => `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
function found<T>(item: T | undefined, what: string): T {
  if (!item) throw new Error(`data/kits.json names ${what}, which does not exist.`);
  return item;
}

export const kits = data.items.map((kit) => {
  const theme = found(themeItems.find((item) => item.id === kit.theme), `the theme ${kit.theme}`);
  const scheme = found(getColorBySlug(theme.colorScheme), `the color scheme ${theme.colorScheme}`) as unknown as Record<string, string>;
  const picture = (id: string) => {
    const graphic = found(stockGraphics.find((item) => item.id === id), `the picture ${id}`);
    return { id, name: graphic.name, href: graphicPath(graphic), src: image(colorArtwork(artworkOn(graphic, kit.ground), scheme)) };
  };
  return {
    ...kit, deck: found(getStarterDeck(kit.deck), `the deck ${kit.deck}`), background: picture(kit.background), graphics: kit.graphics.map(picture),
    ink: scheme[kit.ground.startsWith("dark") ? "light1" : "dark1"]!, paper: scheme[kit.ground]!,
    colors: ["accent1", "accent2", "accent3", "accent4", "dark1", "light2"].map((slot) => scheme[slot]!), scheme: { id: theme.colorScheme, name: scheme.name! },
    fonts: found(getFontSchemeBySlug(theme.fontScheme), `the font scheme ${theme.fontScheme}`),
    icons: kit.icons.map((name) => {
      const [set, icon] = name.split(":") as [string, string];
      return { name, href: `/icons/${set}/${icon}`, src: image(iconFile(found(readIcon(iconSet(set), icon), `the icon ${name}`), scheme.accent1!)) };
    }),
    template: `/decks/kits/${kit.id}/${kit.id}.potx`,
  };
});
