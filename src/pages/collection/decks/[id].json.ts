import { collectionDecks } from "@/lib/collection";
export const prerender = true;
export function getStaticPaths() {
  return collectionDecks.map(({ id, document }) => ({ params: { id }, props: { document } }));
}
export function GET({ props }: { props: { document: unknown } }) {
  return Response.json(props.document);
}
