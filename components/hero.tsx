import { buildEditorUrl } from "@/lib/opf-links";
import { useState } from "react";
import { ChevronDown, Rocket, Search } from "lucide-react";
import { mediaPath, stockGraphics } from "@/lib/stock-items";
import maps from "@/data/maps/list.json";
import { OPEN_SEARCH_EVENT } from "@/lib/open-search";

export type CoverPalette = {
  name: string;
  paper: string;
  ink: string;
  colors: string[];
};

function Choice({ label, options, value, change }: {
  label: string;
  options: string[];
  value: string;
  change: (next: string) => void;
}) {
  return (
    <label>
      {label}
      <select value={value} onChange={event => change(event.target.value)}>
        {options.map(option => <option key={option}>{option}</option>)}
      </select>
      <ChevronDown size={16} aria-hidden />
    </label>
  );
}

// The viewport crops the same arcs to a half-slide or a full-width band.
function Arcs({ colors }: { colors: string[] }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 320 360" preserveAspectRatio="xMidYMid slice">
      <circle cx="370" cy="66" r="145" fill="none" stroke={colors[3]} strokeWidth="40" />
      <circle cx="352" cy="66" r="60" fill={colors[0]} />
      <circle cx="72" cy="382" r="238" fill="none" stroke={colors[0]} strokeWidth="54" />
      <circle cx="192" cy="370" r="154" fill="none" stroke={colors[1]} strokeWidth="54" />
      <circle cx="67" cy="381" r="115" fill={colors[2]} />
    </svg>
  );
}

// The four worries the library removes (docs/positioning.md).
const relief: [string, string][] = [
  ["No blank slide", "Layouts, themes and story outlines to start from."],
  ["No guessing what matches", "Colors, fonts and pictures that follow the deck."],
  ["No license worry", "Open source. Every page says what you may do."],
  ["No made-up names", "Each piece has a name that never changes."],
];

const tries: [string, string][] = [
  ["timeline", "/layouts/timeline"],
  ["sales regions map", "/maps#opf-maps/sales-regions"],
  ["pitch outline", "/narratives"],
  ["dark theme", "/themes"],
];

// Real pieces of the library, each under the words a deck or an agent uses for it.
const salesRegions = (maps as { id: string; hash: string }[]).find((map) => map.id === "sales-regions")!;
const graphicFile = (id: string) => mediaPath(stockGraphics.find((item) => item.id === id)!.file);

export function Hero({ palette }: { palette: CoverPalette & { id: string } }) {
  return (
    <section className="hero wrap">
      <div className="intro">
        <h1>Every slide decision, open source.</h1>
        <p>Themes, colors, fonts, layouts, charts, story outlines and pictures. The choices behind a good deck, already made and free to take, for AI agents, people and code.</p>
        <div className="hero-cta">
          <button type="button" className="primary-link" onClick={() => window.dispatchEvent(new Event(OPEN_SEARCH_EVENT))}>
            <Search size={18} aria-hidden /> Search the library
          </button>
          <a href="/layouts">Browse layouts</a>
          <a href={buildEditorUrl("layouts", "timeline")}>Edit a timeline</a>
        </div>
        <p className="tries">Try: {tries.map(([name, href]) => <a key={name} href={href}>{name}</a>)}</p>
      </div>
      <div className="pieces" aria-label="Pieces of the library with their names">
        <a className="piece lead" href="/maps#opf-maps/sales-regions">
          <div className="slide">
            <span>Annual review</span>
            <strong>Sales by region</strong>
            <img src={`https://media.opf.gallery/opf-maps/${salesRegions.id}.${salesRegions.hash}.svg`} alt="World map with four sales regions in different colors" />
          </div>
          <code>image: opf-maps:sales-regions</code>
        </a>
        <a className="piece" href="/layouts/timeline">
          <div className="shot" data-cover=""><img src="/layout-previews/timeline.svg" alt="" decoding="async" /></div>
          <code>layout: timeline</code>
        </a>
        <a className="piece" href={`/colors/${palette.id}`}>
          <div className="shot swatches" aria-hidden="true">{palette.colors.map((color) => <i key={color} style={{ background: color }} />)}</div>
          <code>colorScheme: {palette.id}</code>
        </a>
        <a className="piece" href="/font-schemes/lora-figtree">
          <div className="shot type" aria-hidden="true"><b>Aa</b><span>Aa</span></div>
          <code>fontScheme: lora-figtree</code>
        </a>
        <a className="piece" href="/backgrounds/wave-lines">
          <div className="shot" data-cover=""><img src={graphicFile("wave-lines")} alt="" decoding="async" /></div>
          <code>background: opf-backgrounds:wave-lines</code>
        </a>
        <a className="piece" href="/icons">
          <div className="shot"><Rocket aria-hidden size={44} strokeWidth={1.5} /></div>
          <code>icon: lucide:rocket</code>
        </a>
      </div>
      <ul className="relief">
        {relief.map(([title, text]) => <li key={title}><strong>{title}</strong>{text}</li>)}
      </ul>
    </section>
  );
}

export function Studio({ palettes }: { palettes: CoverPalette[] }) {
  const [theme, setTheme] = useState("Light");
  const [palette, setPalette] = useState(palettes[0].name);
  const [type, setType] = useState("Serif");
  const [layout, setLayout] = useState("Split");
  const scheme = palettes.find(item => item.name === palette)!;
  const dark = theme === "Dark";
  return (
    <section className="band studio-band" id="design">
      <div className="wrap">
        <div>
          <h2>Then make it match.</h2>
          <p>Pick a theme, a palette and a font pairing. Every layout follows.</p>
          <a href="/themes">All themes</a>
        </div>
        <div className="studio">
          <div className="cover" data-layout={layout} data-type={type}
            style={{ background: dark ? scheme.ink : scheme.paper, color: dark ? scheme.paper : scheme.ink }}>
            <Arcs colors={scheme.colors} />
            <span>Design studies</span>
            <strong>Form in{layout === "Split" ? <br /> : " "}motion</strong>
          </div>
          <fieldset aria-label="Slide design">
            <Choice label="Theme" options={["Light", "Dark"]} value={theme} change={setTheme} />
            <Choice label="Palette" options={palettes.map(item => item.name)} value={palette} change={setPalette} />
            <Choice label="Type" options={["Sans", "Serif"]} value={type} change={setType} />
            <Choice label="Layout" options={["Split", "Stacked"]} value={layout} change={setLayout} />
          </fieldset>
          <p className="cover-caption" aria-live="polite"><b>Form in motion</b> · {theme} · {palette} · {type} · {layout}</p>
        </div>
      </div>
    </section>
  );
}
