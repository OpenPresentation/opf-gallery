// One icon out of a set file of 1 to 2 MB, without parsing the whole of it.
import { iconParts, type IconPath } from "@/lib/icon-path";

export interface IconSetAbout { id: string; name: string; summary: string; version: string; package: string; homepage: string; license: string; copyright: string; licenseText: string; viewBox: [number, number, number, number]; style: "stroke" | "fill"; strokeWidth?: number; strokeLinecap?: string; strokeLinejoin?: string }

/** `text` is a file of /icon-sets/: the set's own fields, then `icons`, then `keywords`. */
export function readIcon(text: string, name: string): { about: IconSetAbout; path: IconPath } | undefined {
  const icons = text.indexOf('"icons":{');
  if (icons < 0 || !/^[a-z0-9][a-z0-9_-]*$/.test(name)) return undefined;
  const key = `"${name}":`;
  const end = text.indexOf('},"keywords":{', icons);
  let at = text.indexOf(key, icons + 8);
  // The name must stand where a key does, not inside another value.
  while (at >= 0 && !"{,".includes(text[at - 1]!)) at = text.indexOf(key, at + 1);
  if (at < 0 || (end >= 0 && at > end)) return undefined;
  const from = at + key.length;
  const close = text[from] === '"' ? text.indexOf('"', from + 1) : text.indexOf("}", from);
  const { $schema: _schema, renamed: _renamed, ...about } = JSON.parse(`${text.slice(0, icons).replace(/,$/, "")}}`) as IconSetAbout & { $schema?: string; renamed?: unknown };
  return { about, path: JSON.parse(text.slice(from, close + 1)) as IconPath };
}

/** The icon as a file of its own, in black: the page puts another color in place of `currentColor`. */
export function iconFile({ about, path }: { about: IconSetAbout; path: IconPath }, color = "#000000"): string {
  const stroke = about.style === "stroke";
  const lines = stroke ? ` stroke="${color}" stroke-width="${about.strokeWidth ?? 2}" stroke-linecap="${about.strokeLinecap ?? "round"}" stroke-linejoin="${about.strokeLinejoin ?? "round"}"` : "";
  const drawing = iconParts(path).map((part) => `<path d="${part.d}"${part.paint === "fill" ? ` fill="${color}" stroke="none"` : part.paint === "stroke" ? ` fill="none" stroke="${color}"` : ""}/>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${about.viewBox[2]}" height="${about.viewBox[3]}" viewBox="${about.viewBox.join(" ")}" fill="${stroke ? "none" : color}"${lines}>${drawing}</svg>`;
}
