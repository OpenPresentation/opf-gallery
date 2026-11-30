// One icon's drawing in an OPF icon set record (spec: icon-set.schema.json). A string is path data drawn the way the set draws
// (its `style`); an object separates the parts a stroke set strokes from those it fills (Tabler has such icons, for example
// `accessible`). No package or Node import here: the icon browser's client component reads it.
export type IconPath = string | { readonly stroke?: string; readonly fill?: string };

export interface IconPart {
  /** `set`: as the set draws; `stroke` and `fill`: that paint alone, whatever the set's style. */
  paint: "set" | "stroke" | "fill";
  d: string;
}

/** The SVG paths that draw one icon, in drawing order (filled parts under stroked ones). */
export function iconParts(icon: IconPath): IconPart[] {
  if (typeof icon === "string") return [{ paint: "set", d: icon }];
  const parts: IconPart[] = [];
  if (icon.fill) parts.push({ paint: "fill", d: icon.fill });
  if (icon.stroke) parts.push({ paint: "stroke", d: icon.stroke });
  return parts;
}
