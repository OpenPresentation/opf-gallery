import { IS_DEFAULT_SITE, SITE_NAME } from "@/lib/gallery-site.mjs";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { SearchCommand } from "@/components/search-command";

const navigation = [
  { name: "OPF Spec", href: "/spec" },
  { name: "Editor", href: "/editor" },
  { name: "Themes", href: "/themes" },
  { name: "Color Schemes", href: "/colors" },
  { name: "Font Schemes", href: "/font-schemes" },
  { name: "Layouts", href: "/layouts" },
  { name: "Narratives", href: "/narratives" },
  { name: "Charts", href: "/charts" },
  { name: "Diagrams", href: "/diagrams" },
  { name: "Icons", href: "/icons" },
  { name: "Shapes", href: "/shapes" },
  { name: "Docs", href: "/docs" },
];

function Wordmark() {
  return (
    <a className="wordmark" href="/">
      <span className="dot" aria-hidden="true" />
      <span>
        {IS_DEFAULT_SITE ? <>OPF<span style={{ color: "var(--ink-400)" }}>.</span>gallery</> : SITE_NAME}
      </span>
    </a>
  );
}

export function Header() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="header">
      <div className="wrap">
        <Wordmark />

        <nav className="nav" aria-label="Main navigation">
          {navigation.map((item) => (
            <a key={item.name} href={item.href}>
              {item.name}
            </a>
          ))}
        </nav>

        <div className="header-right">
          <SearchCommand />

          <button
            type="button"
            className="-mr-3 inline-flex h-11 w-11 items-center justify-center text-[var(--ink-600)] hover:text-[var(--ink-900)] xl:hidden"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle menu"
            aria-controls="site-navigation-menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>
        </div>
      </div>

      <nav
        id="site-navigation-menu"
        aria-label="Menu navigation"
        hidden={!mobileMenuOpen}
        className="xl:hidden max-h-[calc(100dvh-65px)] overflow-y-auto border-t border-border bg-[var(--bg)]"
      >
        <div className="wrap flex flex-col py-3">
          {navigation.map((item) => (
            <a
              key={item.name}
              href={item.href}
              className="flex min-h-11 items-center text-sm text-[var(--ink-600)] hover:text-[var(--ink-900)] transition-colors"
              onClick={() => setMobileMenuOpen(false)}
            >
              {item.name}
            </a>
          ))}
        </div>
      </nav>
    </header>
  );
}
