import opfPackage from "@openpresentation/opf/package.json";

/** Installed `@openpresentation/opf` semver from package.json (not invented). */
export const OPF_CORE_VERSION: string = opfPackage.version;

/**
 * ColorRef on styled table cells and top-level `variables` ship in
 * OPF core 0.11+ (OpenPresentation/opf#95, main `4761091`). TextRun color names
 * validate on 0.10.1 but the full reference-layer snippet shape waits for this gate.
 */
export function opfReferenceLayerEnabled(): boolean {
  const [major, minor] = OPF_CORE_VERSION.split(".").map((part) => Number.parseInt(part, 10));
  return major > 0 || minor >= 11;
}
