import {
  CORE_FONT_POLICY_URL,
  FONT_STATUS_HINTS,
  FONT_REPLACEMENTS_API_PATH,
  exportCaveat,
  fontReplacements,
  formatWidthDelta,
  getSchemeFontRoles,
  statusHintId,
  statusLabel,
  type FontReplacementEntry,
  type FontReplacementStatus,
  type SchemeFontRole,
} from "@/lib/font-replacements";

const STATUS_STYLES: Record<FontReplacementStatus, string> = {
  open: "border-border bg-muted/40 text-foreground",
  "metric-compatible": "border-accent/40 bg-accent/10 text-accent",
  "visual look-alike": "border-border bg-muted/40 text-muted-foreground",
  "no open replacement": "border-dashed border-border bg-transparent text-muted-foreground",
};

/**
 * Pill for how closely the open replacement matches the selected font. It is described by the visible
 * <FontStatusHint> for the same status on the page (aria-describedby), not by a hover-only title.
 */
export function FontStatusBadge({ status, usedDirectly = true }: { status: FontReplacementStatus; usedDirectly?: boolean }) {
  return (
    <span
      aria-describedby={statusHintId(status)}
      className={`inline-block max-w-full rounded-full border px-2.5 py-0.5 text-xs ${STATUS_STYLES[status]}`}
    >
      {statusLabel(status, usedDirectly)}
    </span>
  );
}

/** Visible explanation of a status; render once per status on a page that shows its badge. */
function FontStatusHint({ status }: { status: FontReplacementStatus }) {
  return (
    <p id={statusHintId(status)} className="text-xs leading-relaxed text-muted-foreground">
      <span className="font-medium text-foreground">{statusLabel(status)}:</span> {FONT_STATUS_HINTS[status]}
    </p>
  );
}

function ExternalLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="underline decoration-accent/40 underline-offset-4 hover:text-foreground hover:decoration-accent"
    >
      {children}
    </a>
  );
}

function widthDeltaText(entry: FontReplacementEntry) {
  const measured = entry.replacement?.measured;
  if (!measured) return null;
  return `Measured against ${measured.reference}: text width differs by ${formatWidthDelta(measured.meanAbsWidthDelta)} on average and ${formatWidthDelta(measured.maxAbsWidthDelta)} at most.`;
}

function RoleDetails({ entry }: { entry: FontReplacementEntry }) {
  const replacement = entry.replacement;
  const decision = replacement?.provisionalDecision
    ? fontReplacements.policy.provisionalDecisions.decisions[replacement.provisionalDecision]
    : undefined;
  const lines: React.ReactNode[] = [];

  if (entry.status === "open") {
    lines.push(
      <>
        {entry.family} is an open font ({entry.licenseDetail}).{" "}
        {entry.googleFontsUrl ? <ExternalLink href={entry.googleFontsUrl}>Google Fonts</ExternalLink> : null}
        {entry.googleFontsUrl && entry.sourceUrl ? " · " : null}
        {entry.sourceUrl ? <ExternalLink href={entry.sourceUrl}>Source</ExternalLink> : null}
      </>,
    );
    if (replacement) {
      lines.push(
        <>
          {entry.family} is the former name of {replacement.family}, so previews use the renamed family (
          {replacement.license}).
        </>,
      );
    }
  } else if (replacement) {
    lines.push(
      <>
        {entry.family} is {entry.licenseDetail} and is never bundled. {replacement.family}
        {replacement.weight ? ` at weight ${replacement.weight}` : ""} is open ({replacement.license}).{" "}
        {replacement.googleFontsUrl ? <ExternalLink href={replacement.googleFontsUrl}>Google Fonts</ExternalLink> : null}
        {replacement.googleFontsUrl && replacement.sourceUrl ? " · " : null}
        {replacement.sourceUrl ? <ExternalLink href={replacement.sourceUrl}>Source</ExternalLink> : null}
      </>,
    );
    const delta = widthDeltaText(entry);
    if (delta) lines.push(delta);
    if (entry.alternates.length) lines.push(`Other open fonts in OPF's policy for it: ${entry.alternates.join(", ")}.`);
    if (decision) {
      lines.push(`Provisional choice (${fontReplacements.policy.provisionalDecisions.status ?? "provisional"}); it may change.`);
    }
  } else {
    lines.push(
      `${entry.family} is ${entry.licenseDetail} and is never bundled. OPF has no open replacement for it, so previews fall back to a browser default.`,
    );
  }

  return (
    <ul className="mt-2 space-y-1 text-xs leading-relaxed text-muted-foreground">
      {lines.map((line, index) => (
        <li key={index}>{line}</li>
      ))}
    </ul>
  );
}

function RoleRow({ role }: { role: SchemeFontRole }) {
  const { entry } = role;
  const direct = entry.status === "open" && entry.usedDirectly !== false;
  return (
    <div className="grid gap-2 py-5 md:grid-cols-[7rem_minmax(0,1fr)]" data-font-role={role.role}>
      <h3 className="text-xs uppercase tracking-widest text-muted-foreground">{role.label}</h3>
      <div>
        <dl className="space-y-1.5 text-sm">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <dt className="text-muted-foreground" title="Selected font">Font:</dt>
            <dd className="font-medium text-foreground">{role.selected}</dd>
            <dd className="text-xs text-muted-foreground">
              {entry.licenseClass === "open" ? "open license" : "licensed"}
            </dd>
          </div>
          <div className="flex flex-wrap items-baseline gap-x-2">
            <dt className="text-muted-foreground" title="Previews use">Preview:</dt>
            <dd className="text-foreground">
              {direct ? null : `${role.selected}, else `}
              <span className="font-medium" data-font-replacement>
                {role.previewFamily ?? "a browser default"}
              </span>
            </dd>
            <dd>
              <FontStatusBadge status={entry.status} usedDirectly={entry.usedDirectly !== false} />
            </dd>
          </div>
          <div className="flex flex-wrap items-baseline gap-x-2">
            <dt className="text-muted-foreground" title="PowerPoint export uses">Export:</dt>
            <dd className="text-foreground">
              <span className="font-medium" data-font-export>
                {role.selected}
              </span>
              <span className="text-xs text-muted-foreground" data-font-export-caveat>
                {exportCaveat()}
              </span>
            </dd>
          </div>
        </dl>
        <RoleDetails entry={entry} />
      </div>
    </div>
  );
}

/** Per-role selected / replacement / export fonts for one font scheme (detail page). */
export function FontReplacementPanel({ scheme }: { scheme: { heading: string; body: string } }) {
  const roles = getSchemeFontRoles(scheme);
  const statuses = [...new Set(roles.map((role) => role.entry.status))];
  const commit = fontReplacements.source.commit?.slice(0, 7);

  return (
    <section
      id="font-replacements"
      aria-labelledby="font-replacements-heading"
      className="rounded-lg border border-border bg-card p-6 lg:p-8"
    >
      <h2 id="font-replacements-heading" className="font-display text-2xl text-foreground">
        Open replacement and PowerPoint fonts
      </h2>
      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">
        For each role: the font this scheme names, the open replacement OPF&apos;s font policy identifies for it, and the
        font a PowerPoint export writes. Previews use the selected font if it is installed, otherwise the open replacement.
        See the <ExternalLink href={CORE_FONT_POLICY_URL}>OPF font policy</ExternalLink>.
      </p>
      <div className="mt-4 divide-y divide-border/60 border-t border-border/60">
        {roles.map((role) => (
          <RoleRow key={role.role} role={role} />
        ))}
      </div>
      <div className="space-y-1 border-t border-border/60 pt-4">
        {statuses.map((status) => (
          <FontStatusHint key={status} status={status} />
        ))}
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        Data from OPF core{commit ? ` ${commit}` : ""} (font-policy.json).{" "}
        <a
          href={FONT_REPLACEMENTS_API_PATH}
          className="underline decoration-accent/40 underline-offset-4 hover:text-foreground hover:decoration-accent"
        >
          JSON
        </a>
      </p>
    </section>
  );
}

function countsSentence() {
  const { counts } = fontReplacements;
  return `${counts.families} font families are named by these schemes: ${counts.open} open fonts used directly, ${counts["metric-compatible"]} with a metric-compatible open replacement, ${counts["visual look-alike"]} with a look-alike only, and ${counts["no open replacement"]} with no open replacement.`;
}

const STATUS_ORDER = ["open", "metric-compatible", "visual look-alike", "no open replacement"] as const;

/** Counts and the full family table (font schemes index). */
export function FontReplacementOverview() {
  const { families, unusedWithoutReplacement } = fontReplacements;
  const commit = fontReplacements.source.commit?.slice(0, 7);

  return (
    <section
      id="font-replacements"
      aria-labelledby="font-replacements-heading"
      className="mb-12 rounded-lg border border-border bg-muted/20 p-5 sm:p-6"
    >
      <h2 id="font-replacements-heading" className="font-display text-2xl text-foreground">
        Open replacement fonts
      </h2>
      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">
        {countsSentence()} Each card shows what its previews draw; each scheme page also shows, per role, the selected
        font, its open replacement and the font a PowerPoint export writes{exportCaveat()}, following the{" "}
        <ExternalLink href={CORE_FONT_POLICY_URL}>OPF font policy</ExternalLink>.
      </p>
      <dl className="mt-4 grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-4">
        {STATUS_ORDER.map((status) => (
          <div key={status} className="rounded-md border border-border/60 bg-card p-3">
            <dt>
              <FontStatusBadge status={status} />
            </dt>
            <dd className="mt-2 font-serif text-2xl text-foreground">{fontReplacements.counts[status]}</dd>
            <dd className="mt-1">
              <FontStatusHint status={status} />
            </dd>
          </div>
        ))}
      </dl>
      <details className="mt-5">
        <summary className="min-h-11 cursor-pointer text-sm text-foreground underline decoration-accent/40 underline-offset-4 hover:decoration-accent">
          All {families.length} families
        </summary>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[40rem] text-left">
            <thead>
              <tr className="border-b border-border text-sm text-foreground">
                <th className="py-2 pr-4 font-medium">Selected font</th>
                <th className="py-2 pr-4 font-medium">License</th>
                <th className="py-2 pr-4 font-medium">Open replacement</th>
                <th className="py-2 pr-4 font-medium">Match</th>
                <th className="py-2 font-medium">Width difference</th>
              </tr>
            </thead>
            <tbody>
              {families.map((entry) => (
                <tr key={entry.family} className="border-b border-border/50 text-sm" data-font-family={entry.family}>
                  <td className="py-2 pr-4 text-foreground">{entry.family}</td>
                  <td className="py-2 pr-4 text-muted-foreground">
                    {entry.licenseClass === "open" ? entry.licenseDetail : "licensed"}
                  </td>
                  <td className="py-2 pr-4 text-foreground">
                    {entry.replacement?.family ?? (entry.status === "open" ? entry.family : "no open replacement")}
                  </td>
                  <td className="py-2 pr-4">
                    <FontStatusBadge status={entry.status} usedDirectly={entry.usedDirectly !== false} />
                  </td>
                  <td className="py-2 font-mono text-xs text-muted-foreground">
                    {entry.replacement?.measured ? formatWidthDelta(entry.replacement.measured.meanAbsWidthDelta) : "n/a"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {unusedWithoutReplacement.length ? (
          <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
            OPF&apos;s policy also lists {unusedWithoutReplacement.map((entry) => entry.family).join(", ")} with no open
            replacement; no scheme uses them.
          </p>
        ) : null}
      </details>
      <p className="mt-4 text-xs text-muted-foreground">
        Data from OPF core{commit ? ` ${commit}` : ""} (font-policy.json):{" "}
        <a
          href={FONT_REPLACEMENTS_API_PATH}
          className="underline decoration-accent/40 underline-offset-4 hover:text-foreground hover:decoration-accent"
        >
          {FONT_REPLACEMENTS_API_PATH}
        </a>
        .
      </p>
    </section>
  );
}
