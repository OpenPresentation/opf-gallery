/// <reference types="astro/client" />

interface ImportMetaEnv {
  /** Cloudflare Web Analytics token (pageviews only); unset = off (lib/analytics.ts). */
  readonly PUBLIC_CF_BEACON_TOKEN?: string;
}

/** A WebAssembly module uploaded with the Worker (@cloudflare/vite-plugin `CompiledWasm`). */
declare module "*.wasm?module" {
  const module: WebAssembly.Module;
  export default module;
}

/** The Workers runtime context passed to the fetch handler (the parts cloudflare/worker.ts uses). */
interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

interface ExportedHandler<Env = unknown> {
  fetch?(request: Request, env: Env, ctx: ExecutionContext): Response | Promise<Response>;
}

/** The Worker's bindings, as lib/site-files.ts reads them. */
declare module "cloudflare:workers" {
  export const env: { ASSETS?: { fetch(input: string | URL): Promise<Response> } };
}
