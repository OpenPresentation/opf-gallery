import { buildEditorUrl } from "@/lib/opf-links";
import { useState } from "react";
import { ChevronDown } from "lucide-react";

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

export function Hero({ palettes }: { palettes: CoverPalette[] }) {
  const [theme, setTheme] = useState("Light");
  const [palette, setPalette] = useState(palettes[0].name);
  const [type, setType] = useState("Serif");
  const [layout, setLayout] = useState("Split");
  const scheme = palettes.find(item => item.name === palette)!;
  const dark = theme === "Dark";
  return (
    <section className="hero wrap">
      <div className="intro">
        <h1>Find a slide.<br />Make it yours.</h1>
        <p>Pick a layout. Add your content. Save a deck you can reuse.</p>
        <div className="hero-cta">
          <a className="primary-link" href="/layouts">Browse layouts</a>
          <a href={buildEditorUrl("layouts", "timeline")}>Edit a timeline</a>
        </div>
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
    </section>
  );
}
