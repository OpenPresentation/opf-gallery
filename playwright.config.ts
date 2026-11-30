import {defineConfig} from '@playwright/test';
const baseURL = process.env.GALLERY_BASE ?? 'http://127.0.0.1:4322';
export default defineConfig({
  testDir: './tests/e2e', workers: 1, timeout: process.env.CI ? 90_000 : 30_000, reporter: 'list',
  use: {baseURL, browserName:'chromium', channel:process.platform==='win32'?'msedge':undefined, viewport:{width:1440,height:1000}, trace:'retain-on-failure'},
  // Without GALLERY_BASE the suite runs against the built Worker (pnpm build first): `pnpm preview` is wrangler dev on :4322.
  webServer: process.env.GALLERY_BASE ? undefined : {command:'pnpm preview',url:baseURL,reuseExistingServer:false,timeout:120000},
});
