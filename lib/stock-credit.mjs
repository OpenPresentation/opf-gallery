// The name, link and credit line of the gallery's own pictures. CC0 asks for no credit; we only say that a link is welcome.
// The address is always opf.gallery, also on a self-hosted gallery, because that is where the pictures come from.
const ORIGIN = "https://opf.gallery";

/** The page of a graphic: a background's is under /backgrounds, beside the gallery that lists it. @param {{ id: string, kind: string }} graphic */
export const graphicPath = ({ id, kind }) => `/${kind === "background" ? "backgrounds" : "graphics"}/${id}`;

/** @param {{ id: string, kind: string }} graphic */
export const artworkUrl = (graphic) => `${ORIGIN}${graphicPath(graphic)}`;
/** @param {{ kind: string }} graphic */
export const artworkLibrary = ({ kind }) => (kind === "background" ? "OPF Backgrounds" : "OPF Graphics");
/** @param {{ id: string, kind: string, name: string }} graphic */
export const artworkCredit = (graphic) => `${graphic.name}, from ${artworkLibrary(graphic)}: ${artworkUrl(graphic)}`;

export const CREDIT_ASK = "Free to use. A link to opf.gallery is appreciated.";
