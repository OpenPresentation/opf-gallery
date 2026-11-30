import { getThemePreview, type ThemeItem } from "@/lib/reference-data";

const CHART_BARS = [0.45, 0.7, 0.55, 0.9, 0.65];

/**
 * Renders a believable mini slide in the theme's own colors so theme cards
 * and heroes read as "what a deck in this theme looks like" rather than an
 * empty color swatch.
 */
export function ThemeSlideMock({
  theme,
  size = "card",
}: {
  theme: ThemeItem;
  size?: "card" | "hero";
}) {
  const preview = getThemePreview(theme);
  const isHero = size === "hero";

  return (
    <div
      className={`flex h-full w-full flex-col justify-between ${
        isHero ? "p-6 md:p-10" : "p-5"
      }`}
      style={{ backgroundColor: preview.background }}
    >
      <div>
        <p
          className={`font-medium uppercase tracking-widest ${
            isHero ? "mb-3 text-xs" : "mb-1.5 text-[0.6rem]"
          }`}
          style={{ color: preview.accent }}
        >
          {theme.mood}
        </p>
        <h3
          className={`font-serif leading-tight ${
            isHero ? "max-w-2xl text-4xl md:text-6xl md:leading-none" : "text-2xl"
          }`}
          style={{ color: preview.text }}
        >
          {theme.name} Theme
        </h3>
        <div
          className={`rounded-full ${isHero ? "mt-4 h-1 w-16" : "mt-2.5 h-0.5 w-10"}`}
          style={{ backgroundColor: preview.accent }}
          aria-hidden="true"
        />
        <div className={`space-y-1.5 ${isHero ? "mt-5" : "mt-3"}`} aria-hidden="true">
          <div
            className={`rounded ${isHero ? "h-2 w-64 max-w-[60%]" : "h-1.5 w-36 max-w-[70%]"}`}
            style={{ backgroundColor: preview.text, opacity: 0.35 }}
          />
          <div
            className={`rounded ${isHero ? "h-2 w-48 max-w-[45%]" : "h-1.5 w-28 max-w-[55%]"}`}
            style={{ backgroundColor: preview.text, opacity: 0.2 }}
          />
        </div>
      </div>

      <div className="flex items-end justify-between gap-4" aria-hidden="true">
        <div
          className={`flex flex-1 items-end ${isHero ? "max-w-56 gap-2" : "max-w-36 gap-1.5"}`}
        >
          {CHART_BARS.map((height, index) => (
            <div
              key={index}
              className="flex-1 rounded-t-sm"
              style={{
                height: `${height * (isHero ? 72 : 44)}px`,
                backgroundColor:
                  index === CHART_BARS.length - 2 ? preview.accent : preview.primary,
                opacity: index === CHART_BARS.length - 2 ? 1 : 0.4 + height * 0.5,
              }}
            />
          ))}
        </div>
        <div
          className={`rounded-md border border-black/10 ${
            isHero ? "px-4 py-3" : "px-3 py-2"
          }`}
          style={{ backgroundColor: preview.surface }}
        >
          <div
            className={`rounded ${isHero ? "mb-2 h-2.5 w-16" : "mb-1.5 h-2 w-12"}`}
            style={{ backgroundColor: preview.text, opacity: 0.75 }}
          />
          <div
            className={`rounded ${isHero ? "h-1.5 w-10" : "h-1 w-8"}`}
            style={{ backgroundColor: preview.text, opacity: 0.3 }}
          />
        </div>
      </div>
    </div>
  );
}
