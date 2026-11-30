import { gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { MAX_HASH_IMPORT_BYTES, decodeOpfHashValue, readOpfHashValue } from "@/lib/editor-hash-import";

const encode = (text: string) => gzipSync(Buffer.from(text, "utf8")).toString("base64url");

describe("editor #opf= hash import", () => {
  it("reads the opf value from a hash", () => {
    expect(readOpfHashValue("#opf=abc_-123")).toBe("abc_-123");
    expect(readOpfHashValue("#config=layouts:two-column")).toBeNull();
    expect(readOpfHashValue("#opf=bad value")).toBeNull();
    expect(readOpfHashValue("")).toBeNull();
  });

  it("round-trips gzip + base64url JSON, including non-ASCII text", async () => {
    const text = JSON.stringify({ name: "Überblick — 概要", slides: [{ title: "A".repeat(5000) }] });
    expect(await decodeOpfHashValue(encode(text))).toBe(text);
  });

  it("rejects invalid, non-JSON and oversized payloads", async () => {
    expect(await decodeOpfHashValue("not-gzip")).toBeNull();
    expect(await decodeOpfHashValue(encode("not json"))).toBeNull();
    expect(await decodeOpfHashValue(encode(JSON.stringify({ pad: "x".repeat(MAX_HASH_IMPORT_BYTES) })))).toBeNull();
  });
});
