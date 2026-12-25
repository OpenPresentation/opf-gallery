import logo from "@/public/brand/logo.svg?raw";
import { IS_DEFAULT_SITE, galleryBrand as site } from "@/lib/gallery-site.mjs";
// Ported from app/api/og/route.tsx (D-59): the 1200x630 social card of a page, drawn per query string
// (`title`, `eyebrow`, `description`), so it is rendered by the Worker on request. next/og drew it with satori, resvg
// and its bundled Geist Regular. This is the same pipeline (satori through satori/standalone and @resvg/resvg-wasm 2.4.1;
// both WASM modules are uploaded with the Worker) and the Geist Regular face from @fontsource/geist (OFL-1.1). The face only
// rasterizes the PNG; it is never served as a font. It is the one weight, so no style asks for bold: satori would fake it.
import type { APIRoute } from "astro";
import { initWasm, Resvg } from "@resvg/resvg-wasm";
import resvgWasm from "@resvg/resvg-wasm/index_bg.wasm?module";
import satori, { init as initSatori } from "satori/standalone";
import layoutWasm from "satori/layout.wasm?module";
import geistRegular from "@fontsource/geist/files/geist-latin-400-normal.woff?inline";

export const prerender = false;

const SIZE = { width: 1200, height: 630 };

function clamp(value: string | null, max: number): string {
  const text = (value ?? "").replace(/\s+/g, " ").trim();
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1)}…`;
}

type Style = Record<string, string | number>;
interface Node {
  type: string;
  props: { src?: string; style?: Style; children?: (Node | string)[] | Node | string };
}
// The element shape React.createElement gives satori: one child as itself, several as an array.
const el = (type: string, style: Style, ...children: (Node | string | null)[]): Node => {
  const kept = children.filter((child): child is Node | string => child !== null);
  return { type, props: { style, ...(kept.length ? { children: kept.length === 1 ? kept[0] : kept } : {}) } };
};

let ready: Promise<ArrayBuffer> | undefined;
function setup() {
  ready ??= (async () => {
    await Promise.all([initSatori(layoutWasm as WebAssembly.Module), initWasm(resvgWasm as WebAssembly.Module)]);
    const base64 = (geistRegular as string).slice((geistRegular as string).indexOf(",") + 1);
    return Uint8Array.from(atob(base64), (char) => char.charCodeAt(0)).buffer;
  })();
  return ready;
}

export function card(title: string, eyebrow: string, description: string): Node {
  return el(
    "div",
    {
      width: "100%",
      height: "100%",
      display: "flex",
      flexDirection: "column",
      justifyContent: "space-between",
      boxSizing: "border-box",
      padding: "72px 80px",
      backgroundColor: "#fafaff",
      backgroundImage:
        "radial-gradient(circle at 85% 10%, rgba(124, 93, 250, 0.14), transparent 45%), radial-gradient(circle at 5% 95%, rgba(124, 93, 250, 0.10), transparent 40%)",
      color: "#16161d",
      fontFamily: "sans-serif",
    },
    IS_DEFAULT_SITE
      ? { type: "img", props: { src: "data:image/svg+xml;base64," + btoa(logo), style: { width: 219, height: 48 } } }
      : el("div", { fontSize: 32, letterSpacing: -0.5 }, site.name),
    el(
      "div",
      { display: "flex", flexDirection: "column", gap: 24, maxWidth: 980 },
      eyebrow
        ? el("div", { fontSize: 26, letterSpacing: 5, textTransform: "uppercase", color: "#7c5dfa" }, eyebrow)
        : null,
      el("div", { fontSize: title.length > 36 ? 64 : 84, letterSpacing: -2, lineHeight: 1.05 }, title),
      description ? el("div", { fontSize: 30, lineHeight: 1.4, color: "#5b5870" }, description) : null,
    ),
    el(
      "div",
      { display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 24, color: "#9b94b8" },
      el("div", {}, "The design reference for AI-native presentations"),
      el("div", {}, site.host),
    ),
  );
}

export const GET: APIRoute = async ({ url }) => {
  const title = clamp(url.searchParams.get("title"), 70) || site.name;
  const eyebrow = clamp(url.searchParams.get("eyebrow"), 40);
  const description = clamp(url.searchParams.get("description"), 150);

  const font = await setup();
  const svg = await satori(card(title, eyebrow, description) as never, {
    ...SIZE,
    fonts: [{ name: "geist", data: font, weight: 400, style: "normal" }],
  });
  const resvg = new Resvg(svg, { fitTo: { mode: "width", value: SIZE.width } });
  const rendered = resvg.render();
  const png = rendered.asPng();
  rendered.free();
  resvg.free();

  return new Response(new Uint8Array(png), {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800",
    },
  });
};
