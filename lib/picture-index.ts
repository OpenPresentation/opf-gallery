import { readPictureIndex, type PictureIndex } from "@/lib/picture-search";
import { readSiteFile } from "@/lib/site-files";

let index: Promise<PictureIndex> | undefined;
/** The index is read once for each running Worker: it only changes with a deploy, which starts new ones. */
export function pictureIndex(origin: string): Promise<PictureIndex> {
  index ??= readSiteFile("/libraries/search.txt", origin).then((text) => {
    if (!text) throw new Error("The picture index is missing");
    return readPictureIndex(text);
  }).catch((error) => { index = undefined; throw error; });
  return index;
}
