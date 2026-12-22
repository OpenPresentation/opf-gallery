import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { manifestProblems, run, textProblems } from "../scripts/check-media-urls.mjs";

// RR-20: chart previews are served from the static assets at /media/<key>; nothing may point at the Xano host.
const root = path.resolve(import.meta.dirname, "..");
const manifest = JSON.parse(readFileSync(path.join(root, "media/manifest.json"), "utf8")) as { key: string; sha256: string; contentType: string; chartId: string; field: string }[];
const charts = JSON.parse(readFileSync(path.join(root, "data/charts.json"), "utf8")) as { items: { id: string; preview: { src: string; vectorSrc: string } }[] };

describe("media URLs", () => {
  it("leaves no Xano media host in data/ or public/ and every /media URL is in the manifest", () => {
    const result = run(root);
    expect(result.problems).toEqual([]);
    expect(result.scanned).toBeGreaterThan(100);
  });

  it("points every chart preview at its manifest entry on opf.gallery", () => {
    const byKey = new Map(manifest.map((entry) => [entry.key, entry]));
    expect(charts.items).toHaveLength(33);
    for (const chart of charts.items) {
      for (const [field, type] of [["src", "image/png"], ["vectorSrc", "image/svg+xml"]] as const) {
        const url = chart.preview[field];
        expect(url.startsWith("https://opf.gallery/media/chart-previews/"), url).toBe(true);
        const entry = byKey.get(url.slice("https://opf.gallery/media/".length));
        expect(entry, url).toBeDefined();
        expect(entry?.contentType).toBe(type);
        if (field === "vectorSrc" && entry) {
          expect(readFileSync(path.join(root, "public/media", entry.key))).toEqual(readFileSync(path.join(root, "public/chart-previews", chart.id + ".svg")));
        }
        expect(url).toContain(`.${entry?.sha256.slice(0, 12)}.`);
        expect(entry?.chartId).toBe(chart.id);
        expect(entry?.field).toBe(field);
      }
    }
    expect(manifest).toHaveLength(2 * charts.items.length);
  });

  it("detects every forbidden suffix and scans large inline payloads within a bounded child", () => {
    const keys = new Set<string>();
    for (const suffix of ["io", "com", "dev"]) {
      const host = `Team-42.xano.${suffix}`;
      expect(textProblems("bundle.js", `https://nested.${host}/asset`, keys, { checkKeys: false })[0]).toContain(host);
    }
    const script = `
      import assert from 'node:assert/strict';
      import { textProblems } from './scripts/check-media-urls.mjs';
      const payload = 'Ab09'.repeat(524288);
      assert.deepEqual(textProblems('bundle.js', payload, new Set(), { checkKeys: false }), []);
      const host = ['end-point', 'xano', 'dev'].join('.');
      assert.equal(textProblems('bundle.js', payload + ' https://' + host + '/asset', new Set(), { checkKeys: false }).length, 1);
    `;
    const child = spawnSync(process.execPath, ["--input-type=module", "-e", script], { cwd: root, encoding: "utf8", timeout: 2000 });
    expect(child.error, child.stderr).toBeUndefined();
    expect(child.status, child.stderr).toBe(0);
  });

  it("fails on the Xano host, an unknown /media key and a malformed manifest", () => {
    const host = ["xano", "storyd", "ai"].join(".");
    const keys = new Set(["chart-previews/a.0123456789ab.png"]);
    expect(textProblems("data/x.json", `{"src":"https://${host}/vault/x/001.png"}`, keys, { checkKeys: true })).toHaveLength(1);
    expect(textProblems("data/x.json", `{"src":"https://abc.${["xano", "io"].join(".")}/x"}`, keys, { checkKeys: true })).toHaveLength(1);
    expect(textProblems("data/x.json", '"https://opf.gallery/media/chart-previews/b.0123456789ab.png"', keys, { checkKeys: true })).toHaveLength(1);
    expect(textProblems("data/x.json", '"https://opf.gallery/media/chart-previews/a.0123456789ab.png"', keys, { checkKeys: true })).toEqual([]);
    expect(textProblems("content/x.md", "[Powered by STORYD](https://storyd.ai)", keys, { checkKeys: true })).toEqual([]);
    expect(manifestProblems([{ key: "chart-previews/a.0123456789ab.png", sha256: "0123456789ab" + "0".repeat(52), bytes: 3, contentType: "image/png" }])).toEqual([]);
    expect(manifestProblems([{ key: "x.png", sha256: "zz", bytes: 0, contentType: "image/gif" }]).length).toBeGreaterThan(2);
  });
});
