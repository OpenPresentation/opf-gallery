import { useEffect, useRef, useState } from "react";
import { ChevronDown, Menu, X } from "lucide-react";
import { Wordmark } from "@/components/wordmark";
import { SearchCommand } from "@/components/search-command";

const groups = {
  Stock: [
    ["Photos", "/photos"], ["Icons", "/icons"], ["Logos", "/logos"], ["Maps", "/maps"], ["Flags", "/flags"], ["Backgrounds", "/backgrounds"],
    ["Graphics", "/graphics"], ["Illustrations", "/illustrations"], ["Stickers", "/stickers"], ["Motion graphics", "/motion"],
  ],
  Slides: [
    ["Decks", "/decks"], ["Infographics", "/infographics"], ["Layouts", "/layouts"], ["Charts", "/charts"], ["Diagrams", "/diagrams"], ["Shapes", "/shapes"],
  ],
  Design: [
    ["Themes", "/themes"], ["Kits", "/kits"], ["Color schemes", "/colors"], ["Font schemes", "/font-schemes"],
  ],
  "Writing guides": [
    ["Narratives", "/narratives"], ["Audiences", "/audiences"], ["Tones", "/tones"], ["Purposes", "/purposes"],
  ],
  Tools: [
    ["Editor", "/editor"], ["Saved pictures", "/saved"], ["OPF Spec", "https://www.openpresentation.org/spec/objects"], ["Docs", "/docs"],
  ],
};

export function Header() {
  const [open, setOpen] = useState(false);
  const header = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const outside = (event: Event) => {
      if (!header.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        toggle.current?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return (
    <header ref={header} className="header">
      <div className="wrap">
        <Wordmark />
        <nav className="nav" aria-label="Main navigation">
          <button className="browse-toggle" type="button" ref={toggle}
            aria-label="Browse catalog" aria-controls="site-navigation-menu"
            aria-expanded={open} onClick={() => setOpen(!open)}>
            <span>Browse <ChevronDown size={16} aria-hidden /></span>
            {open ? <X size={20} aria-hidden /> : <Menu size={20} aria-hidden />}
          </button>
          <div id="site-navigation-menu" hidden={!open} className="browse-menu">
            <div className="wrap">
              <a className="compact-collection" href="/decks">Decks</a>
              {Object.entries(groups).map(([label, links]) => (
                <div key={label}>
                  <strong>{label}</strong>
                  {links.map(([name, href]) => (
                    <a key={href} href={href} onClick={() => setOpen(false)}>{name}</a>
                  ))}
                </div>
              ))}
            </div>
          </div>
          <a href="/decks">Decks</a>
          <a href="/editor">Editor</a>
          <a href="/docs">Docs</a>
        </nav>
        <div className="header-right" onClick={() => setOpen(false)}>
          <SearchCommand />
        </div>
      </div>
    </header>
  );
}
