// Films the clips that are drawn in code: node scripts/motion/film.mjs <folder> [id ...]
// Writes <id>-light.mp4, <id>-dark.mp4 and a still beside each. Needs ffmpeg.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { Resvg } from "@resvg/resvg-js";
import * as clips from "./clips.mjs";
import { FPS, SCHEME } from "./list.mjs";

const [folder, ...ids] = process.argv.slice(2);
const kebab = (name) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
const drawn = Object.entries(clips).filter(([, clip]) => clip.seconds).map(([name, clip]) => [kebab(name), clip]);
const scheme = JSON.parse(readFileSync(new URL("../../data/color-schemes.json", import.meta.url))).items.find((item) => item.id === SCHEME);
mkdirSync(folder, { recursive: true });
for (const [id, clip] of drawn.filter(([name]) => !ids.length || ids.includes(name))) for (const ground of ["light", "dark"]) {
  const shot = (s) => new Resvg(clips.frame(clip, s, scheme, ground === "dark"), { fitTo: { mode: "height", value: 1080 }, font: { loadSystemFonts: false } }).render();
  const count = Math.round(clip.seconds * FPS), file = `${folder}/${id}-${ground}`;
  const ffmpeg = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", "1920x1080", "-r", String(FPS), "-i", "-", "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-c:v", "libx264", "-preset", "slow", "-crf", "16", "-tune", "animation", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-movflags", "+faststart", `${file}.mp4`], { stdio: ["pipe", "inherit", "inherit"] });
  // A loop's last frame is the one before its first; a clip that plays once ends on its last moment.
  for (const i of Array(count).keys()) if (!ffmpeg.stdin.write(shot(clip.loop ? i / FPS : (i / (count - 1)) * clip.seconds).pixels)) await once(ffmpeg.stdin, "drain");
  ffmpeg.stdin.end();
  const [code] = await once(ffmpeg, "close");
  if (code) throw new Error(`ffmpeg stopped at ${file}.mp4`);
  writeFileSync(`${file}.png`, shot(clip.still).asPng());
}
