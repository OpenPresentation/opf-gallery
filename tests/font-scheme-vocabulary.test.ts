import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// FA-07 (format audit): font-scheme records use `app: powerpoint | google-slides`, and the `code` role is a family name.
const root = path.resolve(__dirname, "..");
const recordFiles = readdirSync(path.join(root, "public/font-schemes")).filter((file) => file.endsWith(".json") && file !== "index.json");
const records = recordFiles.map((file) => JSON.parse(readFileSync(path.join(root, "public/font-schemes", file), "utf8")));
const data = JSON.parse(readFileSync(path.join(root, "data/font-schemes.json"), "utf8"));

describe("font-scheme vocabulary", () => {
  it("publishes 93 records whose app is powerpoint or google-slides", () => {
    expect(records).toHaveLength(93);
    for (const record of records) expect(["powerpoint", "google-slides"], record.id).toContain(record.app);
  });

  it("keeps the gallery data in step with the published records", () => {
    for (const item of data.items) {
      expect(["powerpoint", "google-slides"], item.id).toContain(item.app);
      expect(item.sourceApp, item.id).toBe(item.app);
    }
  });

  it("publishes `code` as a family-name string on exactly the two monospace records", () => {
    const withCode = records.filter((record) => record.code !== undefined);
    expect(withCode.map((record) => [record.id, record.code]).sort()).toEqual([
      ["consolas", "Consolas"],
      ["courier-new", "Courier New"],
    ]);
  });

  it("uses only the scriptGroup values the schema defines", () => {
    for (const record of records) expect(["latin", "eastAsian", "complexScript"], record.id).toContain(record.scriptGroup);
  });
});
