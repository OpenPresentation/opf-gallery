import { cn } from "@/lib/utils";

interface SlideCardProps {
  title: string;
  description: string;
  tags?: string[];
  children: React.ReactNode;
  className?: string;
  /**
   * The preview is text, not artwork: on a phone the frame grows to fit it instead of cropping it to 16:9 (`.preview-frame`).
   */
  adaptive?: boolean;
}

export function SlideCard({
  title,
  description,
  tags,
  children,
  className,
  adaptive = false,
}: SlideCardProps) {
  return (
    <article className={cn("group", className)}>
      <div
        className={cn(
          "rounded-lg overflow-hidden bg-card border border-border mb-4 transition-all duration-300 group-hover:shadow-lg group-hover:border-accent/20",
          adaptive ? "preview-frame" : "aspect-[16/9]",
        )}
      >
        {children}
      </div>
      <h3 className="font-medium text-foreground mb-1">{title}</h3>
      <p className="text-sm text-muted-foreground leading-relaxed mb-2">
        {description}
      </p>
      {tags && tags.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {tags.map((tag) => (
            <span
              key={tag}
              className="text-xs px-2 py-1 rounded-full bg-muted text-muted-foreground"
            >
              {tag}
            </span>
          ))}
        </div>
      )}
    </article>
  );
}
