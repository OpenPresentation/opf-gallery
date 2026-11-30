import { getColorTokens, type ColorPalette, type ColorTokens, type ContentBlockItem } from "@/lib/reference-data";

interface ContentBlockPreviewProps {
  item: ContentBlockItem;
  colorScheme?: ColorPalette;
  detail?: boolean;
}

export function ContentBlockPreview({
  item,
  colorScheme,
  detail = false,
}: ContentBlockPreviewProps) {
  const tokens = getColorTokens(colorScheme);
  const isDark = tokens.textPrimary.toLowerCase().startsWith("#f");

  return (
    <div
      className="flex h-full flex-col justify-between overflow-hidden p-4 sm:p-5"
      style={{ backgroundColor: tokens.background, color: tokens.textPrimary }}
    >
      <div className="min-w-0">
        <p
          className="mb-2 text-[10px] font-medium uppercase tracking-widest"
          style={{ color: tokens.accent }}
        >
          {item.preview.eyebrow}
        </p>
        <h3
          className="max-w-[16rem] text-pretty font-serif text-xl leading-tight sm:text-2xl sm:leading-8"
          style={{ color: tokens.textPrimary }}
        >
          {item.preview.headline}
        </h3>
        {detail && (
          <p
            className="mt-2 max-w-md text-pretty text-xs leading-relaxed sm:text-sm sm:leading-5"
            style={{ color: tokens.textSecondary }}
          >
            {item.preview.body}
          </p>
        )}
      </div>

      <BlockVisual item={item} tokens={tokens} isDark={isDark} detail={detail} />
    </div>
  );
}

function BlockVisual({
  item,
  tokens,
  isDark,
  detail,
}: {
  item: ContentBlockItem;
  tokens: ColorTokens;
  isDark: boolean;
  detail: boolean;
}) {
  switch (item.preview.kind) {
    case "metrics":
      return <MetricsVisual labels={item.preview.chips} tokens={tokens} />;
    case "timeline":
      return <TimelineVisual labels={item.preview.chips} tokens={tokens} />;
    case "comparison":
      return <ComparisonVisual labels={item.preview.chips} tokens={tokens} />;
    case "table":
      return <TableVisual labels={item.preview.chips} tokens={tokens} />;
    case "chart":
      return <ChartVisual labels={item.preview.chips} tokens={tokens} />;
    case "quote":
      return <QuoteVisual item={item} tokens={tokens} />;
    case "logos":
      return <LogoVisual labels={item.preview.chips} tokens={tokens} />;
    case "agenda":
    case "bullets":
    case "feature":
    case "grid":
    default:
      return (
        <ChipGrid
          labels={item.preview.chips}
          tokens={tokens}
          isDark={isDark}
          detail={detail}
        />
      );
  }
}

function MetricsVisual({
  labels,
  tokens,
}: {
  labels: string[];
  tokens: ColorTokens;
}) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {labels.slice(0, 4).map((label, index) => (
        <div
          key={label}
          className="min-w-0 rounded-md border p-2"
          style={{
            backgroundColor: tokens.surface,
            borderColor: `${tokens.primary}22`,
          }}
        >
          <p
            className="truncate text-[10px] uppercase tracking-wide"
            style={{ color: tokens.textSecondary }}
          >
            {label}
          </p>
          <p className="mt-1 text-base font-semibold tabular-nums" style={{ color: tokens.primary }}>
            {index === 0 ? "+18%" : index === 1 ? "121" : index === 2 ? "3.4x" : "74%"}
          </p>
        </div>
      ))}
    </div>
  );
}

function TimelineVisual({
  labels,
  tokens,
}: {
  labels: string[];
  tokens: ColorTokens;
}) {
  return (
    <div className="space-y-2">
      <div className="h-px w-full" style={{ backgroundColor: `${tokens.primary}33` }} />
      <div className="grid grid-cols-3 gap-2">
        {labels.slice(0, 4).map((label, index) => (
          <div key={label} className="min-w-0">
            <span
              className="mb-2 block size-2 rounded-full"
              style={{ backgroundColor: index === 0 ? tokens.accent : tokens.primary }}
            />
            <p className="truncate text-[11px] font-medium" style={{ color: tokens.textPrimary }}>
              {label}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

function ComparisonVisual({
  labels,
  tokens,
}: {
  labels: string[];
  tokens: ColorTokens;
}) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {labels.slice(0, 2).map((label, index) => (
        <div
          key={label}
          className="min-h-20 rounded-md border p-3"
          style={{
            backgroundColor: index === 0 ? tokens.surface : tokens.primary,
            borderColor: `${tokens.primary}22`,
            color: index === 0 ? tokens.textPrimary : "#ffffff",
          }}
        >
          <p className="text-[10px] uppercase tracking-wide opacity-70">
            {index === 0 ? "Before" : "After"}
          </p>
          <p className="mt-2 text-sm font-medium leading-snug">{label}</p>
        </div>
      ))}
    </div>
  );
}

function TableVisual({
  labels,
  tokens,
}: {
  labels: string[];
  tokens: ColorTokens;
}) {
  return (
    <div className="overflow-hidden rounded-md border" style={{ borderColor: `${tokens.primary}22` }}>
      <div className="grid grid-cols-3 text-[10px] font-medium" style={{ backgroundColor: tokens.primary, color: "#ffffff" }}>
        {labels.slice(0, 3).map((label) => (
          <span key={label} className="truncate px-2 py-1.5">
            {label}
          </span>
        ))}
      </div>
      {[0, 1, 2].map((row) => (
        <div key={row} className="grid grid-cols-3 border-t text-[10px]" style={{ borderColor: `${tokens.primary}22`, color: tokens.textSecondary }}>
          {labels.slice(0, 3).map((label, index) => (
            <span key={`${label}-${row}`} className="truncate px-2 py-1.5">
              {index === row ? "High" : index === 0 ? "Fit" : "Med"}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

function ChartVisual({
  labels,
  tokens,
}: {
  labels: string[];
  tokens: ColorTokens;
}) {
  return (
    <div className="flex items-end gap-2 rounded-md border p-3" style={{ borderColor: `${tokens.primary}22`, backgroundColor: tokens.surface }}>
      {[38, 58, 46, 76].map((height, index) => (
        <div key={height} className="flex min-w-0 flex-1 flex-col items-center gap-1">
          <div
            className="w-full rounded-sm"
            style={{
              height,
              backgroundColor: index === 3 ? tokens.accent : tokens.primary,
              opacity: index === 3 ? 1 : 0.75,
            }}
          />
          <span className="max-w-full truncate text-[9px]" style={{ color: tokens.textSecondary }}>
            {labels[index] ?? `Q${index + 1}`}
          </span>
        </div>
      ))}
    </div>
  );
}

function QuoteVisual({
  item,
  tokens,
}: {
  item: ContentBlockItem;
  tokens: ColorTokens;
}) {
  return (
    <div
      className="rounded-md border-l-4 p-3"
      style={{
        backgroundColor: tokens.surface,
        borderColor: tokens.accent,
      }}
    >
      <p className="line-clamp-3 font-serif text-lg leading-snug" style={{ color: tokens.primary }}>
        "{item.preview.headline}"
      </p>
      <p className="mt-2 text-[10px] uppercase tracking-wide" style={{ color: tokens.textSecondary }}>
        {item.preview.chips.join(" / ")}
      </p>
    </div>
  );
}

function LogoVisual({
  labels,
  tokens,
}: {
  labels: string[];
  tokens: ColorTokens;
}) {
  return (
    <div className="grid grid-cols-4 gap-2">
      {labels.slice(0, 4).map((label) => (
        <div
          key={label}
          className="flex h-12 items-center justify-center rounded-md border px-2 text-center text-[10px] font-medium"
          style={{
            backgroundColor: tokens.surface,
            borderColor: `${tokens.primary}22`,
            color: tokens.textSecondary,
          }}
        >
          <span className="truncate">{label}</span>
        </div>
      ))}
    </div>
  );
}

function ChipGrid({
  labels,
  tokens,
  isDark,
  detail,
}: {
  labels: string[];
  tokens: ColorTokens;
  isDark: boolean;
  detail: boolean;
}) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {labels.slice(0, detail ? 4 : 3).map((label, index) => (
        <div
          key={label}
          className="min-h-12 rounded-md border p-2"
          style={{
            backgroundColor: index === 0 ? tokens.primary : tokens.surface,
            borderColor: `${tokens.primary}22`,
            color: index === 0 ? "#ffffff" : isDark ? tokens.textPrimary : tokens.textSecondary,
          }}
        >
          <p className="truncate text-[10px] uppercase tracking-wide opacity-70">
            {String(index + 1).padStart(2, "0")}
          </p>
          <p className="mt-1 truncate text-xs font-medium">{label}</p>
        </div>
      ))}
    </div>
  );
}
