import { Fragment, useState } from "react";
import type {
  RegionAnchor,
  RegionDirection,
  RegionLeaf,
  RegionNode,
  RegionSplit,
  RegionTree,
} from "@/lib/region-tree";

const DIRECTION_LABEL: Record<RegionDirection, string> = {
  row: "Row, side by side, left to right",
  column: "Column, stacked, top to bottom",
};

const ANCHOR_SOURCE_LABEL = {
  own: "on region",
  split: "from split",
  layout: "from layout",
  default: "default",
} as const;

function anchorText(anchor: RegionAnchor) {
  return [anchor.x && `x ${anchor.x}`, anchor.y && `y ${anchor.y}`].filter(Boolean).join(", ");
}

/** `67%` for a share of the parent's length; whole numbers read better than `66.7%`. */
function percent(share: number) {
  return `${Math.round(share * 100)}%`;
}

function sizeText(node: RegionNode, direction: RegionDirection) {
  const source = node.sizeWritten ? "size" : "default size";
  if (node.size === "auto") return `${source} auto: the height the content needs within the space available`;
  const length = direction === "row" ? "width" : "height";
  const of = node.afterAuto ? "of the space left after gaps and auto entries" : `of the ${length} after gaps`;
  return `${source} ${node.size}: ${node.share === null ? "" : percent(node.share)} ${of}`;
}

function sizeBadge(node: RegionNode) {
  if (node.size === "auto") return "auto";
  return node.share === null ? `${node.size}` : percent(node.share);
}

/** The flex value that draws a node's size in the schematic: numeric sizes share the length, `auto` takes a fixed band. */
function flexFor(node: RegionNode) {
  return node.size === "auto" ? "0 0 22%" : `${node.size} 1 0%`;
}

function Schematic({
  nodes,
  direction,
  active,
  setActive,
}: {
  nodes: RegionNode[];
  direction: RegionDirection;
  active: string | null;
  setActive: (name: string | null) => void;
}) {
  return (
    <div
      className={`flex min-h-0 min-w-0 flex-1 gap-1 ${direction === "row" ? "flex-row" : "flex-col"}`}
    >
      {nodes.map((node, index) =>
        node.type === "split" ? (
          <div
            key={`split-${index}`}
            style={{ flex: flexFor(node) }}
            className="flex min-h-0 min-w-0"
          >
            <Schematic
              nodes={node.children}
              direction={node.direction}
              active={active}
              setActive={setActive}
            />
          </div>
        ) : (
          <div
            key={node.name}
            style={{ flex: flexFor(node) }}
            onMouseEnter={() => setActive(node.name)}
            onMouseLeave={() => setActive(null)}
            className={`flex min-h-0 min-w-0 items-center justify-center overflow-hidden rounded border px-1 text-center font-mono text-[10px] leading-tight transition-colors sm:text-xs sm:leading-4 ${
              active === node.name
                ? "border-accent bg-accent/20 text-foreground"
                : node.heading
                  ? "border-dashed border-border bg-muted text-muted-foreground"
                  : "border-accent/40 bg-accent/5 text-accent"
            }`}
          >
            <span className="truncate">
              {node.order} {node.name}
            </span>
          </div>
        ),
      )}
    </div>
  );
}

function Term({ children }: { children: React.ReactNode }) {
  return <dt className="text-muted-foreground">{children}</dt>;
}

function RegionRules({ region }: { region: RegionLeaf }) {
  const rules = region.rules;
  if (!rules)
    return (
      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
        Heading region: holds the slide&rsquo;s{" "}
        {region.name === "title" ? "title, with its tag and subtitle" : "subtitle"}
        .{region.anchor?.y && ` Vertical anchor: ${region.anchor.y}.`}
      </p>
    );
  const extras = [
    rules.bleed ? "bleeds to the slide edge" : null,
    rules.empty === "keep" ? "keeps its space when empty" : null,
  ].filter(Boolean);
  return (
    <dl className="mt-2 grid grid-cols-[4.5rem_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-xs leading-relaxed">
      <Term>Accepts</Term>
      <dd className="flex flex-wrap gap-1">
        {region.acceptsAny ? (
          <span className="text-foreground">every content kind</span>
        ) : (
          rules.accepts.map((kind) => (
            <span
              key={kind}
              className="rounded-full bg-muted px-2 py-0.5 text-foreground"
            >
              {kind}
            </span>
          ))
        )}
      </dd>
      <Term>Role</Term>
      <dd className="text-foreground">{rules.role}</dd>
      <Term>Flow</Term>
      <dd className="text-foreground">
        {rules.flow}, up to {rules.max} {rules.max === 1 ? "block" : "blocks"}
      </dd>
      {(["x", "y"] as const).map((axis) => (
        <Fragment key={axis}>
          <Term>Anchor {axis}</Term>
          <dd className="text-foreground">
            {region.anchor?.[axis] ?? "automatic"}{" "}
            <span className="text-muted-foreground">
              ({ANCHOR_SOURCE_LABEL[region.anchorSource?.[axis] ?? "default"]})
            </span>
          </dd>
        </Fragment>
      ))}
      {extras.length > 0 && (
        <>
          <Term>Also</Term>
          <dd className="text-foreground">{extras.join(", ")}</dd>
        </>
      )}
    </dl>
  );
}

function RegionItems({
  nodes,
  direction,
  active,
  setActive,
}: {
  nodes: RegionNode[];
  direction: RegionDirection;
  active: string | null;
  setActive: (name: string | null) => void;
}) {
  return (
    <ol className="space-y-3">
      {nodes.map((node, index) =>
        node.type === "split" ? (
          <SplitItem
            key={`split-${index}`}
            split={node}
            parent={direction}
            active={active}
            setActive={setActive}
          />
        ) : (
          <li
            key={node.name}
            onMouseEnter={() => setActive(node.name)}
            onMouseLeave={() => setActive(null)}
            className={`rounded-lg border p-3 transition-colors ${
              active === node.name
                ? "border-accent bg-accent/5"
                : "border-border bg-background"
            }`}
          >
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <span className="font-mono text-xs tabular-nums text-muted-foreground">
                {node.order}
              </span>
              <span className="font-mono text-sm text-foreground">
                {node.name}
              </span>
              <span
                className="ml-auto rounded-full bg-muted px-2 py-0.5 font-mono text-[11px] tabular-nums text-muted-foreground"
                title={sizeText(node, direction)}
              >
                {sizeBadge(node)}
              </span>
            </div>
            <p className="sr-only">{sizeText(node, direction)}</p>
            <RegionRules region={node} />
          </li>
        ),
      )}
    </ol>
  );
}

function SplitItem({
  split,
  parent,
  active,
  setActive,
}: {
  split: RegionSplit;
  parent: RegionDirection;
  active: string | null;
  setActive: (name: string | null) => void;
}) {
  return (
    <li className="rounded-lg border border-dashed border-border p-3">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
          Split
        </span>
        <span className="text-sm text-foreground">
          {DIRECTION_LABEL[split.direction]}
        </span>
        <span
          className="ml-auto rounded-full bg-muted px-2 py-0.5 font-mono text-[11px] tabular-nums text-muted-foreground"
          title={sizeText(split, parent)}
        >
          {sizeBadge(split)}
        </span>
      </div>
      <p className="sr-only">{sizeText(split, parent)}</p>
      {split.anchor && (
        <p className="mt-1 text-xs text-muted-foreground">
          Anchor {anchorText(split.anchor)}. Body regions inherit each axis they leave unset.
        </p>
      )}
      <div className="mt-3">
        <RegionItems
          nodes={split.children}
          direction={split.direction}
          active={active}
          setActive={setActive}
        />
      </div>
    </li>
  );
}

/** The layout's region list: regions in reading order, nested by splits, with size shares, direction and rules. */
export function LayoutRegions({ tree }: { tree: RegionTree }) {
  const [active, setActive] = useState<string | null>(null);
  return (
    <section
      className="mt-10 border-t border-border pt-8"
      aria-labelledby="layout-regions-heading"
    >
      <div className="mb-6 max-w-3xl">
        <h3
          id="layout-regions-heading"
          className="scroll-mt-24 font-display text-xl text-foreground"
        >
          Regions, in reading order
        </h3>
        <p className="mt-3 leading-relaxed text-muted-foreground">
          This layout is one list of {tree.regionCount}{" "}
          {tree.regionCount === 1 ? "region" : "regions"}, declared once. The
          list runs as a{" "}
          <span className="text-foreground">
            {tree.direction === "row" ? "row" : "column"}
          </span>
          . A split can nest another row or column. Numeric sizes share the
          width or height left after gaps and content-sized entries.
        </p>
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="min-w-0">
          <div
            aria-hidden="true"
            className="flex aspect-video w-full rounded-lg border border-border bg-white p-1.5"
          >
            <Schematic
              nodes={tree.children}
              direction={tree.direction}
              active={active}
              setActive={setActive}
            />
          </div>
          <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
            The schematic shows the numeric sizes in proportion. Each auto
            entry gets an illustrative band. Dashed boxes are heading regions.
          </p>
        </div>
        <div className="min-w-0">
          <p className="mb-3 text-xs leading-relaxed text-muted-foreground">
            <span className="font-medium text-foreground">
              {DIRECTION_LABEL[tree.direction]}.
            </span>{" "}
            {tree.anchor
              ? `Anchor ${anchorText(tree.anchor)} is written once on the layout. Body regions inherit each axis from the nearest split or the layout.`
              : "Each axis uses automatic placement unless the layout, a split, or the region sets it."}
            {!tree.hasTitle &&
              " There is no title region, so a slide with headings gets an implicit auto row on top."}
          </p>
          <RegionItems
            nodes={tree.children}
            direction={tree.direction}
            active={active}
            setActive={setActive}
          />
        </div>
      </div>
    </section>
  );
}
