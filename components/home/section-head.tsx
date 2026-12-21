export function SectionHead({ title, meta, href, action }: {
  title: string;
  meta: string;
  href?: string;
  action?: string;
}) {
  return (
    <div className="section-head">
      <div>
        <h2>{title}</h2>
        <p>{meta}</p>
      </div>
      {href && <a href={href}>{action}</a>}
    </div>
  );
}
