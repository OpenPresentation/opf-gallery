import type { HeaderFooterItem } from "@/lib/reference-data";

interface HeaderFooterPreviewProps {
  item: HeaderFooterItem;
  detail?: boolean;
}

export function HeaderFooterPreview({ item, detail = false }: HeaderFooterPreviewProps) {
  const title = detail ? item.name : "Quarterly Operating Review";

  return (
    <div
      aria-hidden="true"
      className="relative h-full w-full overflow-hidden bg-card"
    >
      <div className="absolute inset-0 bg-[linear-gradient(90deg,hsl(var(--border))_1px,transparent_1px),linear-gradient(0deg,hsl(var(--border))_1px,transparent_1px)] bg-[size:48px_48px] opacity-20" />

      {item.preview.badge === "classification" && (
        <div className="absolute inset-x-0 top-0 z-10 bg-accent/10 px-5 py-1 text-center text-[10px] font-medium uppercase tracking-[0.18em] text-accent">
          {item.preview.headerCenter}
        </div>
      )}

      <div className="absolute inset-x-5 top-4 z-10 grid grid-cols-3 items-center gap-3 text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
        <span className="truncate text-left">{item.preview.headerLeft}</span>
        <span className="truncate text-center">
          {item.preview.badge === "classification" ? null : item.preview.headerCenter}
        </span>
        <span className="truncate text-right">{item.preview.headerRight}</span>
      </div>

      <div className="absolute left-5 right-5 top-[24%]">
        <div className="mb-3 h-2 w-24 rounded-full bg-accent/70" />
        <h3 className="max-w-[74%] font-serif text-2xl leading-tight text-foreground md:text-3xl md:leading-9">
          {title}
        </h3>
        <div className="mt-5 grid max-w-[72%] gap-2">
          <div className="h-2 rounded-full bg-foreground/20" />
          <div className="h-2 w-4/5 rounded-full bg-foreground/15" />
          <div className="h-2 w-2/3 rounded-full bg-foreground/10" />
        </div>
      </div>

      <div className="absolute bottom-[19%] right-6 h-[22%] w-[25%] rounded-md border border-border bg-background/70">
        <div className="flex h-full items-end gap-1.5 px-3 pb-3">
          <span className="h-[38%] flex-1 rounded-t bg-accent/55" />
          <span className="h-[68%] flex-1 rounded-t bg-accent/70" />
          <span className="h-[48%] flex-1 rounded-t bg-foreground/25" />
          <span className="h-[82%] flex-1 rounded-t bg-accent/80" />
        </div>
      </div>

      <div className="absolute inset-x-5 bottom-4 z-10 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 border-t border-border/80 pt-2 text-[10px] text-muted-foreground">
        <span className="truncate text-left">{item.preview.footerLeft}</span>
        <span className="truncate text-center">{item.preview.footerCenter}</span>
        <span className="truncate text-right font-mono">{item.preview.footerRight}</span>
      </div>
    </div>
  );
}
