// One answer to "may I use this at work?", the same words on every picture page and in the search for agents. Client-safe.
export type PictureRights = "free" | "notice" | "trademark";
export const pictureRights = ({ license, trademarks }: { license: string; trademarks?: boolean }): PictureRights =>
  trademarks ? "trademark" : license === "CC0-1.0" || license === "public-domain" ? "free" : "notice";
export const rightsLabels: Record<PictureRights, string> = { free: "Free, also for client work", notice: "Keep the notice", trademark: "Trademark of its owner" };
export const rightsNotes: Record<PictureRights, string> = {
  free: "Use it, change it and share it. No credit needed.",
  notice: "Free, also for client work. If you hand on the picture file itself, keep its license notice with it.",
  trademark: "Free to download. Use it to name the company or product, not to suggest that they back you.",
};
export const licenseName = (license: string) => (license === "CC0-1.0" ? "CC0" : license === "public-domain" ? "Public domain" : license);
