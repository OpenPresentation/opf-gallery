import { cn } from "@/lib/utils";
import type { ImageTreatmentItem } from "@/lib/reference-data";

interface ImageTreatmentPreviewProps {
  treatment: ImageTreatmentItem;
}

export function ImageTreatmentPreview({ treatment }: ImageTreatmentPreviewProps) {
  return (
    <div
      className="relative h-full w-full overflow-hidden bg-background"
      role="img"
      aria-label={`${treatment.name} image treatment preview`}
    >
      <PreviewFrame treatment={treatment.preview} />
    </div>
  );
}

function PreviewFrame({ treatment }: { treatment: string }) {
  switch (treatment) {
    case "full-bleed":
      return (
        <PhotoCanvas className="h-full w-full">
          <div className="absolute inset-0 bg-foreground/20" />
          <HeadlineBlock className="left-6 top-6 text-background" />
        </PhotoCanvas>
      );
    case "text-overlay":
      return (
        <PhotoCanvas className="h-full w-full">
          <div className="absolute inset-0 bg-foreground/55" />
          <div className="absolute left-7 top-1/2 w-1/2 -translate-y-1/2">
            <div className="mb-3 h-3 w-28 rounded-full bg-background" />
            <div className="h-2 w-40 rounded-full bg-background/75" />
          </div>
        </PhotoCanvas>
      );
    case "side-by-side":
      return (
        <div className="grid h-full grid-cols-[46%_54%]">
          <PhotoCanvas className="h-full w-full" />
          <div className="flex h-full flex-col justify-center bg-card px-7">
            <div className="mb-3 h-3 w-24 rounded-full bg-foreground/80" />
            <div className="mb-2 h-2 w-36 rounded-full bg-muted-foreground/45" />
            <div className="h-2 w-28 rounded-full bg-muted-foreground/30" />
          </div>
        </div>
      );
    case "caption-overlay":
      return (
        <div className="flex h-full items-center justify-center bg-muted/50 p-5">
          <PhotoCanvas className="relative h-full w-full rounded-md">
            <div className="absolute bottom-0 left-0 right-0 bg-foreground/75 px-4 py-3">
              <div className="h-2 w-36 rounded-full bg-background/90" />
            </div>
          </PhotoCanvas>
        </div>
      );
    case "masked-shape":
      return (
        <div className="relative h-full bg-card">
          <div className="absolute left-8 top-8 h-3 w-32 rounded-full bg-foreground/80" />
          <div className="absolute left-8 top-16 h-2 w-44 rounded-full bg-muted-foreground/35" />
          <PhotoCanvas
            className="absolute right-9 top-1/2 h-28 w-28 -translate-y-1/2"
            style={{ clipPath: "polygon(25% 5%, 75% 5%, 100% 50%, 75% 95%, 25% 95%, 0 50%)" }}
          />
        </div>
      );
    case "circular-crop":
      return (
        <div className="flex h-full items-center justify-center gap-8 bg-card">
          <PhotoCanvas className="h-28 w-28 rounded-full shadow-sm" />
          <div>
            <div className="mb-3 h-3 w-28 rounded-full bg-foreground/80" />
            <div className="mb-2 h-2 w-36 rounded-full bg-muted-foreground/35" />
            <div className="h-2 w-24 rounded-full bg-muted-foreground/25" />
          </div>
        </div>
      );
    case "rounded-card":
      return (
        <div className="flex h-full items-center justify-center bg-muted/40 p-7">
          <PhotoCanvas className="h-full w-full rounded-lg border border-border shadow-sm">
            <div className="absolute left-4 top-4 h-2 w-20 rounded-full bg-background/85" />
            <div className="absolute bottom-4 left-4 right-4 h-10 rounded-md bg-background/80" />
          </PhotoCanvas>
        </div>
      );
    case "duotone":
      return (
        <PhotoCanvas className="h-full w-full grayscale">
          <div className="absolute inset-0 bg-accent/70 mix-blend-multiply" />
          <div className="absolute inset-0 bg-background/20 mix-blend-screen" />
        </PhotoCanvas>
      );
    case "background-blur":
      return (
        <div className="relative h-full bg-card">
          <PhotoCanvas className="absolute inset-0" />
          <div className="absolute inset-0 bg-background/40" />
          <div className="absolute left-8 top-1/2 w-52 -translate-y-1/2 rounded-lg border border-border bg-card p-5">
            <div className="mb-3 h-3 w-28 rounded-full bg-foreground/80" />
            <div className="mb-2 h-2 w-36 rounded-full bg-muted-foreground/35" />
            <div className="h-2 w-24 rounded-full bg-muted-foreground/25" />
          </div>
        </div>
      );
    case "image-strip":
      return (
        <div className="flex h-full flex-col justify-end gap-5 bg-card p-5">
          <HeadlineBlock className="left-5 top-5 text-foreground" />
          <div className="grid h-20 grid-cols-3 gap-3">
            <PhotoCanvas className="rounded-md" />
            <PhotoCanvas className="rounded-md" />
            <PhotoCanvas className="rounded-md" />
          </div>
        </div>
      );
    case "collage-grid":
      return (
        <div className="grid h-full grid-cols-2 gap-3 bg-card p-5">
          <PhotoCanvas className="rounded-md" />
          <PhotoCanvas className="rounded-md" />
          <PhotoCanvas className="rounded-md" />
          <PhotoCanvas className="rounded-md" />
        </div>
      );
    case "device-frame":
      return (
        <div className="flex h-full items-center justify-center bg-muted/35">
          <div className="h-[82%] w-[42%] rounded-[1.5rem] bg-foreground p-3 shadow-sm">
            <div className="h-full rounded-[1rem] bg-background p-3">
              <div className="mb-3 h-3 w-20 rounded-full bg-accent/70" />
              <div className="space-y-2">
                <div className="h-9 rounded-md bg-muted" />
                <div className="h-9 rounded-md bg-muted" />
                <div className="h-14 rounded-md bg-accent/20" />
              </div>
            </div>
          </div>
        </div>
      );
    case "cutout-subject":
      return (
        <div className="relative h-full bg-card">
          <div className="absolute left-8 top-8 h-3 w-32 rounded-full bg-foreground/80" />
          <div className="absolute left-8 top-16 h-2 w-44 rounded-full bg-muted-foreground/35" />
          <div className="absolute bottom-8 right-16 h-5 w-32 rounded-full bg-foreground/10 blur-sm" />
          <div className="absolute bottom-9 right-20 h-32 w-24 rounded-t-full bg-accent/55" />
          <div className="absolute bottom-24 right-28 h-10 w-10 rounded-full bg-background" />
        </div>
      );
    case "watermark":
      return (
        <div className="relative h-full bg-card p-8">
          <div className="absolute right-8 top-8 h-24 w-24 rounded-full border-8 border-accent/10" />
          <div className="relative z-10 mt-12">
            <div className="mb-3 h-3 w-32 rounded-full bg-foreground/80" />
            <div className="mb-2 h-2 w-48 rounded-full bg-muted-foreground/35" />
            <div className="h-2 w-36 rounded-full bg-muted-foreground/25" />
          </div>
        </div>
      );
    case "image-as-background":
      return (
        <PhotoCanvas className="h-full w-full opacity-45">
          <div className="absolute inset-8 rounded-lg border border-foreground/15 bg-background/65 p-6">
            <div className="mb-3 h-3 w-32 rounded-full bg-foreground/80" />
            <div className="mb-2 h-2 w-44 rounded-full bg-muted-foreground/40" />
            <div className="h-2 w-28 rounded-full bg-muted-foreground/30" />
          </div>
        </PhotoCanvas>
      );
    case "monochrome":
      return (
        <PhotoCanvas className="h-full w-full grayscale">
          <div className="absolute bottom-6 left-6 h-1.5 w-24 rounded-full bg-accent" />
        </PhotoCanvas>
      );
    case "cinematic-crop":
      return (
        <div className="relative h-full bg-foreground">
          <PhotoCanvas className="absolute inset-x-0 top-0 h-[62%]" />
          <div className="absolute bottom-6 left-7">
            <div className="mb-3 h-3 w-36 rounded-full bg-background/90" />
            <div className="h-2 w-24 rounded-full bg-background/55" />
          </div>
        </div>
      );
    default:
      return <PhotoCanvas className="h-full w-full" />;
  }
}

function PhotoCanvas({
  className,
  children,
  style,
}: {
  className?: string;
  children?: React.ReactNode;
  style?: React.CSSProperties;
}) {
  return (
    <div
      className={cn("relative overflow-hidden bg-muted", className)}
      style={style}
    >
      <div className="absolute inset-0 bg-gradient-to-br from-accent/35 via-muted to-foreground/45" />
      <div className="absolute bottom-0 left-0 h-2/5 w-full bg-foreground/25" />
      <div className="absolute bottom-[28%] left-[12%] h-10 w-20 skew-x-[-14deg] bg-background/35" />
      <div className="absolute right-[16%] top-[18%] h-12 w-16 rounded-sm bg-background/25" />
      {children}
    </div>
  );
}

function HeadlineBlock({
  className,
}: {
  className?: string;
}) {
  return (
    <div className={cn("absolute", className)}>
      <div className="mb-3 h-3 w-32 rounded-full bg-current" />
      <div className="h-2 w-24 rounded-full bg-current opacity-65" />
    </div>
  );
}
