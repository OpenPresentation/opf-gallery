import { SlideCard } from "./slide-card";

const layouts = [
  {
    title: "Title Slide",
    description:
      "Bold, centered typography with minimal elements. Perfect for opening your presentation with impact.",
    tags: ["Opening", "Impact", "Minimal"],
  },
  {
    title: "Two Column",
    description:
      "Content split into two equal columns for comparing concepts or showing related information side by side.",
    tags: ["Comparison", "Balance", "Content"],
  },
  {
    title: "Image Focus",
    description:
      "Full-bleed imagery with overlaid text. Ideal for emotional storytelling and visual impact.",
    tags: ["Visual", "Emotional", "Story"],
  },
  {
    title: "Data Visualization",
    description:
      "Clean charts and graphs with supporting text. Present complex data in digestible formats.",
    tags: ["Charts", "Analytics", "Data"],
  },
  {
    title: "Quote Highlight",
    description:
      "Large typography for testimonials or key statements. Add authority and emphasis to your message.",
    tags: ["Testimonial", "Authority", "Focus"],
  },
  {
    title: "Section Divider",
    description:
      "Simple transitional slides that signal a new topic. Help your audience follow the presentation flow.",
    tags: ["Transition", "Structure", "Navigation"],
  },
];

export function LayoutsSection() {
  return (
    <section id="layouts" className="py-20 px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-12">
          <p className="text-sm uppercase tracking-widest text-accent mb-2">
            01
          </p>
          <h2 className="font-display text-3xl md:text-4xl text-foreground mb-4">
            Slide Layouts
          </h2>
          <p className="text-muted-foreground max-w-2xl">
            The foundation of every great presentation. Choose layouts that
            serve your content and guide your audience through your narrative.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {layouts.map((layout, index) => (
            <SlideCard
              key={layout.title}
              title={layout.title}
              description={layout.description}
              tags={layout.tags}
            >
              <LayoutPreview type={index} />
            </SlideCard>
          ))}
        </div>
      </div>
    </section>
  );
}

function LayoutPreview({ type }: { type: number }) {
  const previews = [
    // Title Slide
    <div
      key="title"
      className="w-full h-full flex items-center justify-center p-8 bg-gradient-to-br from-foreground to-foreground/80"
    >
      <div className="text-center">
        <div className="w-48 h-3 bg-background/90 rounded mx-auto mb-3" />
        <div className="w-32 h-2 bg-background/50 rounded mx-auto" />
      </div>
    </div>,

    // Two Column
    <div key="two-col" className="w-full h-full flex p-6 gap-4 bg-card">
      <div className="flex-1 space-y-2">
        <div className="w-full h-3 bg-foreground/80 rounded" />
        <div className="w-3/4 h-2 bg-muted-foreground/30 rounded" />
        <div className="w-full h-2 bg-muted-foreground/30 rounded" />
        <div className="w-2/3 h-2 bg-muted-foreground/30 rounded" />
      </div>
      <div className="flex-1 space-y-2">
        <div className="w-full h-3 bg-foreground/80 rounded" />
        <div className="w-3/4 h-2 bg-muted-foreground/30 rounded" />
        <div className="w-full h-2 bg-muted-foreground/30 rounded" />
        <div className="w-2/3 h-2 bg-muted-foreground/30 rounded" />
      </div>
    </div>,

    // Image Focus
    <div
      key="image"
      className="w-full h-full bg-gradient-to-br from-accent/20 to-accent/40 flex items-end p-6"
    >
      <div className="space-y-2">
        <div className="w-40 h-3 bg-foreground rounded" />
        <div className="w-24 h-2 bg-foreground/60 rounded" />
      </div>
    </div>,

    // Data Visualization
    <div key="data" className="w-full h-full p-6 bg-card flex flex-col">
      <div className="w-32 h-3 bg-foreground/80 rounded mb-4" />
      <div className="flex-1 flex items-end gap-2 px-4">
        <div className="flex-1 bg-accent/60 rounded-t" style={{ height: "60%" }} />
        <div className="flex-1 bg-accent/80 rounded-t" style={{ height: "80%" }} />
        <div className="flex-1 bg-accent rounded-t" style={{ height: "45%" }} />
        <div className="flex-1 bg-accent/70 rounded-t" style={{ height: "90%" }} />
        <div className="flex-1 bg-accent/50 rounded-t" style={{ height: "55%" }} />
      </div>
    </div>,

    // Quote
    <div
      key="quote"
      className="w-full h-full flex items-center justify-center p-8 bg-muted"
    >
      <div className="text-center space-y-3">
        <div className="text-4xl text-accent font-serif">{'"'}</div>
        <div className="w-48 h-2 bg-foreground/60 rounded mx-auto" />
        <div className="w-40 h-2 bg-foreground/60 rounded mx-auto" />
        <div className="w-20 h-1.5 bg-muted-foreground/50 rounded mx-auto mt-4" />
      </div>
    </div>,

    // Section Divider
    <div
      key="divider"
      className="w-full h-full flex items-center justify-center bg-foreground"
    >
      <div className="text-center">
        <div className="w-8 h-8 rounded-full border-2 border-background/40 mx-auto mb-3" />
        <div className="w-24 h-2 bg-background/80 rounded mx-auto" />
      </div>
    </div>,
  ];

  return previews[type % previews.length];
}
