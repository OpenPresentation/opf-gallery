import type {Download,FrameLocator,Page} from '@playwright/test';

// Editor 0.25 (RR-98) replaced the PowerPoint dialog with one Export menu: choose "PowerPoint" and the file downloads.
// At phone width the header buttons sit behind "More". A failed export shows in the status card (data-state="error"); report
// it instead of waiting for a download that never comes. Editor 0.36 keeps the Export panel open while the file is made and
// shows the result at its top, so the panel is closed here before the caller presses something it covers.
export async function exportPowerPoint(page:Page,scope:Page|FrameLocator=page,timeout=120_000):Promise<Download> {
  const trigger=scope.getByRole('button',{name:'Export',exact:true});
  const download=page.waitForEvent('download',{timeout});
  const failure=scope.locator('.opf-export-status[data-state="error"]').waitFor({timeout}).then(async()=>{throw new Error(`PowerPoint export failed: ${await scope.locator('.opf-export-status').innerText()}`);});
  download.catch(()=>{});failure.catch(()=>{});
  if(!await trigger.isVisible())await scope.getByRole('button',{name:'More',exact:true}).click();
  await trigger.click();
  const item=scope.getByRole('menuitem',{name:/^PowerPoint/});
  await item.waitFor();
  await item.click();
  const made=await Promise.race([download,failure]);
  const panel=scope.locator('.opf-export-panel');
  if(await panel.isVisible())await page.keyboard.press('Escape');
  await panel.waitFor({state:'hidden'});
  return made;
}
