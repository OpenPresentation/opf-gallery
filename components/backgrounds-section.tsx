const backgrounds = [
  {
    name: "Solid Color",
    description: "Clean and distraction-free. Let your content take center stage.",
    usage: "Data-heavy slides, text content, formal presentations",
    preview: "bg-foreground",
  },
  {
    name: "Subtle Gradient",
    description: "Adds depth without overwhelming. Creates visual interest while maintaining professionalism.",
    usage: "Title slides, section dividers, key messages",
    preview: "bg-gradient-to-br from-foreground to-foreground/70",
  },
  {
    name: "Geometric Pattern",
    description: "Modern and dynamic. Subtle patterns that add texture without competing with content.",
    usage: "Tech presentations, innovation topics, creative briefs",
    preview: "geometric",
  },
  {
    name: "Photography",
    description: "Emotional and immersive. High-quality imagery that reinforces your message.",
    usage: "Storytelling, brand presentations, impact moments",
    preview: "photo",
  },
  {
    name: "Abstract Shapes",
    description: "Contemporary and artistic. Organic forms that feel fresh and creative.",
    usage: "Design presentations, creative pitches, modern brands",
    preview: "abstract",
  },
  {
    name: "Minimal Texture",
    description: "Subtle paper or fabric textures that add warmth and tactile quality.",
    usage: "Premium presentations, luxury brands, editorial content",
    preview: "texture",
  },
];

const backgroundTips = [
  "Ensure 4.5:1 contrast ratio between text and background for accessibility",
  "Use imagery that supports your message, never as decoration alone",
  "Consider how backgrounds will appear on different projectors and screens",
  "Less is more—busy backgrounds distract from your content",
];

export function BackgroundsSection() {
  return (
    <section id="backgrounds" className="py-20 px-6 lg:px-8 bg-muted/30">
      <div className="mx-auto max-w-7xl">
        <div className="mb-12">
          <p className="text-sm uppercase tracking-widest text-accent mb-2">
            04
          </p>
          <h2 className="font-display text-3xl md:text-4xl text-foreground mb-4">
            Backgrounds
          </h2>
          <p className="text-muted-foreground max-w-2xl">
            The backdrop sets the stage for your content. Choose backgrounds
            that enhance readability and reinforce your visual identity.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 mb-16">
          {backgrounds.map((bg) => (
            <article
              key={bg.name}
              className="group"
            >
              <div className="aspect-[16/9] rounded-lg overflow-hidden border border-border mb-4 transition-all duration-300 group-hover:shadow-lg group-hover:border-accent/20">
                <BackgroundPreview type={bg.preview} />
              </div>
              <h3 className="font-medium text-foreground mb-1">{bg.name}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed mb-2">
                {bg.description}
              </p>
              <p className="text-xs text-muted-foreground/70 uppercase tracking-wide">
                {bg.usage}
              </p>
            </article>
          ))}
        </div>

        {/* Tips */}
        <div className="bg-card rounded-lg border border-border p-8">
          <h3 className="font-display text-xl text-foreground mb-6">
            Background Best Practices
          </h3>
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {backgroundTips.map((tip, index) => (
              <li key={index} className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-accent/10 text-accent text-xs flex items-center justify-center flex-shrink-0 mt-0.5">
                  {index + 1}
                </span>
                <span className="text-sm text-muted-foreground">{tip}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

function BackgroundPreview({ type }: { type: string }) {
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
        <div
          className="absolute w-48 h-48 rounded-full bg-accent/20 -top-12 -right-12"
        />
        <div
          className="absolute w-32 h-32 rounded-full bg-muted -bottom-8 -left-8"
        />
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
