// Helpers of index.astro, moved from the Next.js page (static React; no client code).
import { CatalogItemActions } from "@/components/catalog-item-actions";
import { backgroundBestPractices, backgroundItems } from "@/lib/reference-data";

export function BackgroundPreview({ type }: { type: string }) {
  if (type === "gradient") {
    return (
      <div className="w-full h-full bg-gradient-to-br from-foreground to-foreground/70 relative">
        <div className="absolute bottom-4 left-4">
          <div className="w-20 h-2 bg-background/80 rounded mb-1" />
          <div className="w-14 h-1.5 bg-background/50 rounded" />
        </div>
      </div>
    );
  }

  if (type === "geometric") {
    return (
      <div className="w-full h-full bg-foreground relative overflow-hidden">
        <div className="absolute inset-0 opacity-20">
          {[...Array(12)].map((_, i) => (
            <div
              key={i}
              className="absolute border border-background/30"
              style={{
                width: `${30 + (i % 3) * 20}px`,
                height: `${30 + (i % 3) * 20}px`,
                left: `${(i % 4) * 25}%`,
                top: `${Math.floor(i / 4) * 35}%`,
                transform: `rotate(${i * 15}deg)`,
              }}
            />
          ))}
        </div>
        <div className="absolute bottom-4 left-4">
          <div className="w-20 h-2 bg-background/80 rounded mb-1" />
          <div className="w-14 h-1.5 bg-background/50 rounded" />
        </div>
      </div>
    );
  }

  if (type === "photo") {
    return (
      <div className="w-full h-full bg-gradient-to-br from-accent/40 via-accent/20 to-muted relative">
        <div className="absolute inset-0 bg-foreground/30" />
        <div className="absolute bottom-4 left-4 right-4">
          <div className="w-32 h-3 bg-background rounded mb-2" />
          <div className="w-48 h-2 bg-background/70 rounded" />
        </div>
      </div>
    );
  }

  if (type === "abstract") {
    return (
      <div className="w-full h-full bg-card relative overflow-hidden">
        <div className="absolute w-48 h-48 rounded-full bg-accent/20 -top-12 -right-12" />
        <div className="absolute w-32 h-32 rounded-full bg-muted -bottom-8 -left-8" />
        <div className="absolute bottom-4 left-4">
          <div className="w-24 h-2 bg-foreground/80 rounded mb-1" />
          <div className="w-16 h-1.5 bg-foreground/50 rounded" />
        </div>
      </div>
    );
  }

  if (type === "texture") {
    return (
      <div
        className="w-full h-full relative"
        style={{
          backgroundColor: "#f5f0eb",
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)'/%3E%3C/svg%3E")`,
          backgroundBlendMode: "multiply",
        }}
      >
        <div className="absolute bottom-4 left-4">
          <div className="w-28 h-2 bg-foreground/80 rounded mb-1" />
          <div className="w-20 h-1.5 bg-foreground/50 rounded" />
        </div>
      </div>
    );
  }

  return (
    <div className={`w-full h-full ${type} relative`}>
      <div className="absolute bottom-4 left-4">
        <div className="w-24 h-2 bg-background/80 rounded mb-1" />
        <div className="w-16 h-1.5 bg-background/50 rounded" />
      </div>
    </div>
  );
}
