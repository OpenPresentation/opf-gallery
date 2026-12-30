import { execFileSync } from "node:child_process";
import { stat } from "node:fs/promises";

/** The files that `pnpm dev` and `pnpm build` prepare and that tests read: icon sets, picture libraries and the picture search. */
export default async function prepare() {
  for (const script of ["prepare-icon-sets", "prepare-libraries", "prepare-picture-search"]) execFileSync(process.execPath, [`scripts/${script}.mjs`], { stdio: "pipe" });
  await stat("public/libraries/search.txt");
}
