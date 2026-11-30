import { createHash } from "node:crypto";
import { copyFile, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, expect, it } from "vitest";
import { DEFAULT_GALLERY_ORIGIN, galleryAssetUrl, gallerySite } from "../lib/gallery-site.mjs";
import { configureGalleryEditor } from "../scripts/configure-gallery-editor.mjs";

const origin = "https://slides.example.org";
const name = "Example Research Slides";
const editor = path.resolve(import.meta.dirname, "../public/opf-editor");
const temp: string[] = [];
afterEach(async () => Promise.all(temp.splice(0).map(dir => rm(dir, {recursive: true, force: true}))));

it("validates the public build inputs and supports local testing", () => {
  expect(gallerySite(origin + "/", name)).toEqual({ origin, name, host: "slides.example.org" });
  expect(gallerySite("http://localhost:4321", name).origin).toBe("http://localhost:4321");
  for (const url of ["http://slides.example.org", origin + "/decks", origin + "?foo", "https://name:password@slides.example.org", origin + "#top"]) {
    expect(() => gallerySite(url, name)).toThrow();
  }
  expect(() => gallerySite(origin, " ")).toThrow();
  expect(galleryAssetUrl(DEFAULT_GALLERY_ORIGIN + "/media/chart.png", origin)).toBe(origin + "/media/chart.png");
});

it("configures the editor and its manifest without changing embedded OPF catalog identities", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "opf-gallery-host-"));
  temp.push(dir);
  for (const f of ["index.html", "galleries.json", "gallery.json", "manifest.json"]) await copyFile(path.join(editor, f), path.join(dir, f));
  const before = JSON.parse(await readFile(path.join(dir, "gallery.json"), "utf8"));
  const catalogs = (data: typeof before) => data.items.map((item: {opf: {catalogs: unknown}}) => item.opf.catalogs);
  await configureGalleryEditor(dir, name, origin);
  const snapshot = JSON.parse(await readFile(path.join(dir, "gallery.json"), "utf8"));
  expect(catalogs(snapshot)).toEqual(catalogs(before));
  expect(snapshot.source).toBe(origin);
  expect(snapshot.name).toBe(name + " · workspace examples");
  const galleries = JSON.parse(await readFile(path.join(dir, "galleries.json"), "utf8"));
  expect(galleries).toContainEqual({name: name + " · live registry", url: origin + "/registry.json"});
  const manifest = JSON.parse(await readFile(path.join(dir, "manifest.json"), "utf8"));
  for (const file of ["index.html", "galleries.json", "gallery.json"]) {
    const bytes = await readFile(path.join(dir, file));
    expect(createHash("sha256").update(bytes).digest("hex")).toBe(manifest.files[file]);
  }
});
