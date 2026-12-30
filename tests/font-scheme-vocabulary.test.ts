import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// FA-07 (format audit): font-scheme records use `app: powerpoint | google-slides`, and the `code` role is a family name.
const root = path.resolve(__dirname, "..");
const recordFiles = readdirSync(path.join(root, "public/font-schemes")).filter((file) => file.endsWith(".json") && file !== "index.json");
const records = recordFiles.map((file) => JSON.parse(readFileSync(path.join(root, "public/font-schemes", file), "utf8")));
const data = JSON.parse(readFileSync(path.join(root, "data/font-schemes.json"), "utf8"));

describe("font-scheme vocabulary", () => {
  it("keeps 93 app-specific schemes and 15 portable schemes", () => {
    expect(records).toHaveLength(108);
    const portable = records.filter((record) => record.app === undefined);
    expect(portable.map((item) => item.id).sort()).toEqual([
      "anton-work", "bebas-source", "bitter-roboto", "caslon-work", "dm-sans", "figtree", "garamond-figtree", "inter",
      "lora-figtree", "montserrat-source", "playfair-source", "poppins-opensans", "raleway-source", "redhat", "source-sans",
    ]);
    for (const record of records.filter((item) => item.app !== undefined)) {
      expect(["powerpoint", "google-slides"], record.id).toContain(record.app);
    }
  });

  it("keeps the gallery data in step with the published records", () => {
    for (const item of data.items) {
      expect(item.app, item.id).toBe(records.find((record) => record.id === item.id)?.app);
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
