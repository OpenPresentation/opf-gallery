// The infographics of the catalog, grouped by the job they do. Each is a layout, a diagram or a chart that has its own page.
import { chartItems, diagramItems, layouts } from "@/lib/reference-data";
import { getLayoutExamples } from "@/lib/layout-examples";

type Kind = "layout" | "diagram" | "chart";
export interface Infographic { id: string; kind: Kind; name: string; description: string; href: string; preview: string }
export interface InfographicGroup { id: string; name: string; intro: string; items: Infographic[] }

const GROUPS: { id: string; name: string; intro: string; items: `${Kind}:${string}`[] }[] = [
  { id: "timelines", name: "Timelines and roadmaps", intro: "What happens when.", items: ["layout:timeline", "diagram:gantt", "diagram:timeline", "layout:path", "diagram:kanban"] },
  { id: "processes", name: "Processes and steps", intro: "What to do first, next and last.", items: ["layout:process", "layout:chevrons", "layout:vertical-process", "layout:stairs", "diagram:flowchart", "diagram:user-journey"] },
  { id: "cycles", name: "Cycles and connections", intro: "How parts feed each other.", items: ["layout:cycle", "layout:hub", "layout:linked-rings", "layout:converging", "layout:honeycomb", "diagram:mindmap"] },
  { id: "org-charts", name: "Org charts and hierarchies", intro: "Who reports to whom, and what belongs to what.", items: ["layout:org-chart", "layout:hierarchy", "layout:pyramid", "layout:inverted-pyramid", "layout:nested-circles", "layout:team"] },
  { id: "funnels", name: "Funnels and flows", intro: "Where people or money drop out.", items: ["layout:funnel", "chart:funnel", "diagram:sankey", "chart:waterfall"] },
  { id: "comparisons", name: "Comparisons", intro: "This or that, and why.", items: ["layout:comparison", "layout:matrix", "layout:venn", "layout:table", "diagram:quadrant", "chart:bar"] },
  { id: "parts", name: "Parts of a whole", intro: "How a total breaks down.", items: ["chart:doughnut", "chart:pie", "chart:treemap", "chart:sunburst", "chart:pictogram", "chart:stacked-bar"] },
  { id: "numbers", name: "Big numbers and dashboards", intro: "The few figures that matter.", items: ["layout:metrics", "layout:numbers", "layout:scorecard", "layout:dashboard", "chart:bullet", "chart:radial-bar"] },
];

export const infographicGroups: InfographicGroup[] = (() => {
  const previews = Object.fromEntries(getLayoutExamples().map(({ id, preview }) => [id, preview]));
  const find: Record<Kind, (id: string) => Infographic | undefined> = {
    layout: (id) => { const item = layouts.find((layout) => layout.id === id); return item && { id, kind: "layout", name: item.label ?? id, description: item.summary ?? "", href: `/layouts/${id}`, preview: previews[id] ?? `/layout-previews/${id}.svg` }; },
    diagram: (id) => { const item = diagramItems.find((diagram) => diagram.id === id); return item && { id, kind: "diagram", name: item.name, description: item.description, href: `/diagrams/${id}`, preview: `/diagram-previews/${id}.svg` }; },
    chart: (id) => { const item = chartItems.find((chart) => chart.id === id); return item && { id, kind: "chart", name: item.name, description: item.description, href: `/charts/${id}`, preview: `/chart-previews/${id}.svg` }; },
  };
  return GROUPS.map((group) => ({ ...group, items: group.items.map((reference) => {
    const [kind, id] = reference.split(":") as [Kind, string];
    const item = find[kind](id);
    if (!item) throw new Error(`Infographics: there is no ${kind} "${id}".`);
    return item;
  }) }));
})();
export const infographicCount = infographicGroups.reduce((sum, group) => sum + group.items.length, 0);
export const infographicKinds: Record<Kind, string> = { layout: "Layout", diagram: "Diagram", chart: "Chart" };
