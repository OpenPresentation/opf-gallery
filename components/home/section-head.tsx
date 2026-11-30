import type { ReactNode } from "react";

export function SectionHead({
  num,
  label,
  title,
  meta,
  labelOnDark = false,
}: {
  num: string;
  label: string;
  title: ReactNode;
  meta: ReactNode;
  labelOnDark?: boolean;
}) {
  return (
    <div className="section-head">
      <div>
        <div
          className="label"
          style={labelOnDark ? { color: "var(--ink-400)" } : undefined}
        >
          <span className="num">{num}</span>
          <span
            className="bar"
            style={labelOnDark ? { background: "var(--ink-700)" } : undefined}
          />
          {label}
        </div>
        <h2>{title}</h2>
      </div>
      <p className="meta">{meta}</p>
    </div>
  );
}
