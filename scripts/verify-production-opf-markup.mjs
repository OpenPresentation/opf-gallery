import { SITE_URL } from "../lib/gallery-site.mjs";
import { assertOpfMarkup } from './assert-opf-markup.mjs';
const url = process.env.GALLERY_VERIFY_URL ?? `${SITE_URL}/colors/corporate-trust`;
const response = await fetch(url, { redirect: 'follow' });
if (!response.ok) throw new Error(`GET ${url} failed: HTTP ${response.status}`);
assertOpfMarkup(await response.text(), url);
console.log(`OK — ${url} contains a schema-valid OPF document.`);
