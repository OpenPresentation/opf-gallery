// Keep per-customer build output separate from the versioned package and editor inputs.
import { fileURLToPath } from 'node:url';
import { IS_DEFAULT_SITE } from '../lib/gallery-site.mjs';
export const sourcePublicDir = fileURLToPath(new URL('../public/', import.meta.url));
export const galleryPublicDir = IS_DEFAULT_SITE ? sourcePublicDir : fileURLToPath(new URL('../.astro/gallery-public/', import.meta.url));
