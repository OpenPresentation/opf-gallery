import { galleryBrand as site } from "@/lib/gallery-site.mjs";

export function AgentsSection() {
  return (
    <section className="band agents" id="agents">
      <div className="wrap">
        <div>
          <h2>For developers and agents</h2>
          <p>Fetch the same catalog as JSON. Use the IDs in an Open Presentation Format file and export it with the OPF CLI.</p>
          <a href="/docs/api">API reference</a>
          <a href="/llms.txt">Discovery index</a>
        </div>
        <pre className="codeblock" tabIndex={0} aria-label="Example commands"><code>{`curl ${site.origin}/api/themes.json
curl ${site.origin}/api/color-schemes.json
curl ${site.origin}/api/narratives.json

# Export your local presentation
opf convert deck.opf.json deck.pptx`}</code></pre>
      </div>
    </section>
  );
}
