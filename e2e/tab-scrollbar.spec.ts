import { expect, test } from '@playwright/test';

test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } });
for (const theme of ['light', 'dark']) {
  test(`Reiterleisten scrollen nur bei Platzmangel horizontal (${theme})`, async ({ page }) => {
    const labels = ['Liste', 'Haushalte', 'Dubletten', 'Profile', 'Auswertungen'];
    await page.setContent(`<!doctype html><html data-theme="${theme}"><body>
      <nav class="subnav">${labels.map(label => `<a href="#">${label}</a>`).join('')}</nav>
      <div class="sheet-tabs">${labels.map(label => `<button>${label}</button>`).join('')}</div>
    </body></html>`);
    await page.addStyleTag({ path: 'src/web/styles/tokens.css' });
    await page.addStyleTag({ path: 'src/web/styles/app.css' });
    await page.locator('a').first().evaluate(el => el.setAttribute('aria-current', 'page'));
    await page.locator('button').first().evaluate(el => el.setAttribute('aria-selected', 'true'));

    for (const width of [1024, 320]) {
      await page.setViewportSize({ width, height: 600 });
      for (const selector of ['.subnav', '.sheet-tabs']) {
        const metrics = await page.locator(selector).evaluate(bar => {
          const active = bar.firstElementChild!;
          const aligned = Math.abs(active.getBoundingClientRect().bottom - bar.getBoundingClientRect().top - bar.clientHeight) < 1;
          bar.scrollLeft = bar.scrollWidth;
          return {
            aligned,
            vertical: bar.scrollHeight - bar.clientHeight,
            scrolled: bar.scrollLeft > 0,
            lastVisible: bar.lastElementChild!.getBoundingClientRect().right <= bar.getBoundingClientRect().right + 1,
          };
        });
        expect.soft(metrics, `${selector} bei ${width}px`).toEqual({
          aligned: true, vertical: 0, scrolled: width === 320, lastVisible: true,
        });
      }
    }
  });
}
