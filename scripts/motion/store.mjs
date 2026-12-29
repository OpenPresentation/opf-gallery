// Prepares finished clips for the public picture store (docs/picture-store.md) and writes data/motion.json.
// node scripts/motion/store.mjs <folder with <id>-<light|dark>.mp4 and .png> <empty folder for the store>. Uploads nothing.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { list, SCHEME } from "./list.mjs";

const [from, to] = process.argv.slice(2), library = "opf-motion-graphics", LIMIT = 8 * 1024 * 1024;
mkdirSync(`${to}/${library}`, { recursive: true });
const items = list.map((clip) => {
  const probe = (file) => JSON.parse(execFileSync("ffprobe", ["-v", "error", "-select_streams", "v", "-show_entries", "stream=codec_name,pix_fmt,width,height,r_frame_rate,duration", "-of", "json", file], { encoding: "utf8" })).streams[0];
  let seconds;
  const files = Object.fromEntries(["light", "dark"].map((ground) => {
    const name = `${clip.id}${ground === "dark" ? "-dark" : ""}`, source = `${from}/${clip.id}-${ground}`, film = probe(`${source}.mp4`);
    if (film.codec_name !== "h264" || film.pix_fmt !== "yuv420p" || film.width !== 1920 || film.height !== 1080 || film.r_frame_rate !== "30/1") throw new Error(`${source}.mp4 is not a 1920x1080 H.264 film at 30 frames a second`);
    seconds = Math.round(Number(film.duration) * 10) / 10;
    // The files of one clip share the hash of its film.
    const hash = createHash("sha256").update(readFileSync(`${source}.mp4`)).digest("hex").slice(0, 12);
    const put = (ext) => { const bytes = readFileSync(`${source}.${ext}`), key = `${library}/${name}.${hash}.${ext}`; if (bytes.length > LIMIT) throw new Error(`${key} is larger than 8 MB`); copyFileSync(`${source}.${ext}`, `${to}/${key}`); return { key, bytes: bytes.length, sha256: createHash("sha256").update(bytes).digest("hex") }; };
    return [ground, { video: put("mp4"), still: put("png") }];
  }));
  return { ...clip, width: 1920, height: 1080, seconds, license: "CC0-1.0", files };
});
writeFileSync(new URL("../../data/motion.json", import.meta.url), `${JSON.stringify({ colorScheme: SCHEME, items }, null, 2)}\n`);
console.log(`${items.length} clips, ${(items.flatMap((item) => Object.values(item.files).flatMap(Object.values)).reduce((sum, file) => sum + file.bytes, 0) / 1e6).toFixed(0)} MB`);
