import { galleryBrand as site } from "@/lib/gallery-site.mjs";

export function AgentsSection() {
  return (
    <section className="band agents" id="agents">
      <div className="wrap">
        <div>
          <h2>For developers and agents</h2>
          <p>Every layout, theme and picture has a name that stays the same and a JSON record. Ask for a picture by what it shows, or fetch a timeline and export it.</p>
          <a href="/docs/api">API reference</a>
          <a href="/llms.txt">Agent index</a>
          <a href="https://github.com/OpenPresentation/opf/blob/main/packages/cli/README.md#drawing-and-powerpoint">CLI setup</a>
        </div>
        <pre className="codeblock" tabIndex={0} aria-label="Find a picture by name, then download and export a timeline"><code>{`# Find a picture and write its name in your deck
curl -fsS "${site.origin}/api/pictures?q=sales+regions&limit=1" \\
  | jq -r '.pictures[0].name'
# opf-maps:sales-regions

# Requires curl, jq and OPF with PPTX support
curl -fsS ${site.origin}/registry/layouts/timeline.json \\
  | jq -r '.opf[0].source' > deck.opf.json

opf convert deck.opf.json deck.pptx`}</code></pre>
      </div>
    </section>
  );
}
