// Build-time inputs. Files in collection/decks are intentionally published. Each deck embeds its referenced records.
import { embed, validate } from "@openpresentation/opf";
import { gallery } from "@openpresentation/gallery";
import records from "../collection/catalog.json";
import { SITE_URL } from "./gallery-site.mjs";

const files = import.meta.glob<Record<string, unknown>>("../collection/decks/*.opf.json", {
  eager: true, import: "default",
});

export const organizationCatalog = { ...records, source: SITE_URL + "/collection/catalog.json" };
// Check every record, including those that no published deck uses.
const catalogValidation = validate({
  $schema: "https://openpresentation.org/schema/opf/v1",
  name: "Collection catalog",
  catalogs: { organization: organizationCatalog },
  slides: [{ title: "Collection catalog" }],
});
if (!catalogValidation.valid) throw new Error("collection/catalog.json: " + JSON.stringify(catalogValidation.findings));

export function publishCollectionDeck(file: string, input: Record<string, unknown>) {
  const id = file.split("/").pop()!.replace(/\.opf\.json$/, "");
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) throw new Error("Use a lowercase, hyphenated deck filename: " + file);
  const catalogs = (input.catalogs ?? {}) as Record<string, unknown>;
  if ("organization" in catalogs) throw new Error(file + " reserves catalogs.organization for collection/catalog.json");
  const result = embed({
    ...input,
    catalogs: { ...catalogs, organization: { source: organizationCatalog.source } },
  }, { catalogs: [gallery, organizationCatalog] });
  const checked = validate(result.document);
  if (!checked.valid || result.unresolved.length) throw new Error(file + ": " + JSON.stringify([...checked.findings, ...result.unresolved]));
  return { id, document: result.document, title: String(input.name ?? id) };
}

export const collectionDecks = Object.entries(files).map(([file, input]) => publishCollectionDeck(file, input));
