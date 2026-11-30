import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { validate } from "@openpresentation/opf";
import { gallery } from "@openpresentation/gallery";
import { toSvg } from "@openpresentation/opf-render/svg";
import {
	getLayoutExamples,
	getLayoutExplorerItem,
} from "@/lib/layout-examples";
import { GET } from "@/src/pages/api/layout-examples.json";

const root = path.resolve(import.meta.dirname, "..");

describe("portable layout examples", () => {
	it("covers all 38 package layouts with standalone valid OPF and use guidance", () => {
		const examples = getLayoutExamples();
		expect(examples).toHaveLength(38);
		expect(examples.map((item) => item.id).sort()).toEqual(
			Object.keys(gallery.layouts).sort(),
		);
		for (const item of examples) {
			expect(item.description.trim().length, item.id).toBeGreaterThan(20);
			expect(validate(item.document).valid, item.id).toBe(true);
			const doc = item.document as {
				catalogs: { default: { layouts: Record<string, unknown> } };
			};
			expect(doc.catalogs.default.layouts[item.id], item.id).toEqual(
				gallery.layouts[item.id],
			);
		}
	});

	it("pairs every portable document with its exact actual rendered SVG", () => {
		for (const item of getLayoutExamples()) {
			expect(item.preview).toMatch(
				/^\/layout-(?:previews|examples)\/[a-z][a-z-]*\.svg$/,
			);
			const preview = readFileSync(
				path.join(root, "public", item.preview),
				"utf8",
			);
			expect(`${toSvg(item.document, 1).trimEnd()}\n`, item.id).toBe(preview);
			for (const region of item.regions ?? []) {
				expect(region.x).toBeGreaterThanOrEqual(0);
				expect(region.y).toBeGreaterThanOrEqual(0);
				expect(region.width).toBeGreaterThan(0);
				expect(region.height).toBeGreaterThan(0);
				expect(region.x + region.width).toBeLessThanOrEqual(100.001);
				expect(region.y + region.height).toBeLessThanOrEqual(100.001);
			}
		}
	});

	it("does not let a caller alter another request and rejects unknown layout ids", () => {
		const item = getLayoutExplorerItem("cover");
		item.document.name = "Changed by caller";
		expect(getLayoutExplorerItem("cover").document.name).not.toBe(
			"Changed by caller",
		);
		expect(() => getLayoutExplorerItem("absent-layout")).toThrow(
			/Unknown layout/,
		);
	});

	it("publishes the same complete documents and preview references through the JSON API", async () => {
		const response = GET();
		expect(response.headers.get("content-type")).toContain("application/json");
		const body = await response.json();
		expect(body.schemaVersion).toBe(1);
		expect(body.examples).toEqual(getLayoutExamples());
		expect(body.notice).toMatch(/illustrative/);
		expect(body).not.toHaveProperty("status");
	});
});
