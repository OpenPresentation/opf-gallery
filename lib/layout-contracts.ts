import {layoutEntries} from '@openpresentation/opf/composition';
import galleryLayouts from '@/data/layouts.json';
import sampleImage from '@/data/layout-example-image.json';

type LayoutRecord = Record<string, any>;
export {default as sampleImage} from '@/data/layout-example-image.json';
export function getLayoutRecord(id: string): LayoutRecord {
  // Generated package-backed page cache; records are authored in packages/gallery of OpenPresentation/opf.
  const record = galleryLayouts.items.find(x => x.id === id);
  if (!record) throw new Error(`Unknown layout: ${id}`);
  return record;
}
// Picture bullets (design.listBullet: 'image') draw the primary organization's icon logo (OPF 0.18: logos live on the organization),
// so the example of a layout that declares them carries an organization with one: a 64x64 square mark
// (generated here, no third-party artwork) that reads on both light and dark themes.
const BULLET_LOGO = {src: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABAAgMAAADXB5lNAAAADFBMVEVOReVOReVQR+b5+f/7+tIgAAAAAnRSTlMLvrm+ingAAAAJcEhZcwAACxMAAAsTAQCanBgAAADrSURBVDiNtZTBDcIwDEUtJDgwAiMwDXN0CRihI3DgQL4PHSH7dAAOlaiRmzZNbIEQEpYqxS+S7dr+IaJtg9nCidSyDwT1d6sPtER0LMGdiEofINrU4FKHAFra1+BKhxrc6iTAvSxLLXwBYIzeAZEaRJGxBCwi0hegUzAU4KzguYKgvkiTAYv0+mEBnaaIKcgEol5ySjyDqbYxg3SMsoKHBUMKjRnwAvoMpgr432Co08IWBl/6aEC0vx9tgzrbQrZNDnYMsIOCGyXbYcOuA9zC4MOO/bC4bvmdPJyAnMScCJ1MvZCd1N1jYJ6LF85Qs0+tcdGDAAAAAElFTkSuQmCC', alt: 'Example logo'};
// A layout record's design hints apply from the record itself: core resolves every shared key per key, the slide's design
// first, then the deck's, then the layout's (FA-17). An example therefore never copies them into the slide, so a deck setting
// (say design.contentBox: false) still wins over the layout. It carries only the sample a hint needs to draw: for picture bullets,
// an organization with an icon logo (deck level, since OPF 0.18 has no logo asset in design). The layout's media regions are filled by the example's images.
export const SAMPLE_ORGANIZATION = {id: 'example-organization', name: 'Example Organization', logo: {icon: BULLET_LOGO}};
export function layoutNeedsLogo(layout: LayoutRecord): boolean {
  return (layout.design ?? {}).listBullet === 'image';
}
// The sample title is the layout label.
export function sampleTitle(layout: LayoutRecord): string {
  return layout.label ?? layout.name;
}
export function samplePayload(type: string, index: number): Record<string, any> {
  switch (type) {
    case 'text': return {text: ['A clear supporting point.', 'Explain the evidence.', 'Describe the next step.'][index % 3]};
    case 'list': return {list: ['First point', 'Supporting detail', 'Next step']};
    case 'image': return {image: {src: sampleImage, alt: 'Illustrative landscape'}};
    case 'video': return {video: {src: 'https://example.com/video.mp4', description: 'Replace with your video URL'}};
    case 'chart': return {chart: {type: 'column', data: {columns: ['Category', 'Revenue'], rows: [['Q1', 12], ['Q2', 19], ['Q3', 27]]}}};
    case 'table': return {table: {columns: ['Option', 'Value'], rows: [['Current', '12'], ['Target', '19']]}};
    case 'code': return {code: {source: 'const result = 42;', language: 'javascript'}};
    case 'metric': return {metric: {value: [34, 98, 72, 25, 48, 16][index % 6], label: `Metric ${index + 1}`}};
    case 'quote': return {quote: {text: 'Make the important point easy to understand.', attribution: 'Example speaker'}};
    case 'timeline': return {timeline: {events: [{when: 'Now', what: 'Plan'}, {when: 'Next', what: 'Build'}, {when: 'Later', what: 'Launch'}]}};
    case 'diagram': return {diagram: {source: 'flowchart LR\n  A[Plan] --> B[Build] --> C[Launch]', alt: 'Plan, then build, then launch.'}};
    default: throw new Error(`Unsupported content placeholder: ${type}`);
  }
}
export function layoutExampleSlide(id: string) {
  const layout = getLayoutRecord(id), slide: Record<string, any> = {id: 'gallery-preview-1', layout: id};
  const body: Record<string, any>[] = [];
  // The region list in reading order: headings carry no rules, every body region does (defaults and inherited anchor applied).
  const entries = layoutEntries(layout);
  if (entries.some(entry => entry.name === 'title')) slide.title = sampleTitle(layout);
  if (entries.some(entry => entry.name === 'subtitle')) slide.subtitle = 'Supporting context.';
  // Explicit region pins make the example exercise every region, including supporting regions.
  for (const {name, region} of entries) {
    if (!region) continue;
    const kind = region.accepts.find(type => type !== 'group');
    if (!kind) throw new Error(`Layout ${id}/${name} has no sampleable kind`);
    for (let n = 0; n < Math.min(region.max ?? 3, 3); n++) body.push({...samplePayload(kind, body.length), region: name});
  }
  if (body.length > 0) slide.blocks = body;
  return slide;
}
