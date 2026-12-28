import { expect, test } from '@playwright/test';
import { generate } from 'lean-qr';
import { toSvgDataURL } from 'lean-qr/extras/svg';
import { signIn } from './helpers.ts';

for (const mobile of [false, true]) {
  test(`mandate signature: ${mobile ? 'QR handoff' : 'touch canvas'}, acceptance files a signed mandate PDF`, async ({ page, browser }) => {
    await signIn(page);
    await page.request.patch('/api/v1/organization', { headers: { 'if-match': '*' }, data: { creditorId: 'DE98ZZZ09999999999', mandateSignature: 'required' } });
    const slug = `unterschrift-${Date.now()}`;
    expect((await page.request.post('/api/v1/application-forms', { data: { slug, title: 'Mitglied werden', consentText: 'Ich erkenne die Satzung an.', askMandate: true } })).ok()).toBe(true);

    try {
      if (!mobile) await page.addInitScript(() => Object.defineProperty(navigator, 'maxTouchPoints', { value: 5 }));
      const session = mobile ? page.waitForResponse(r => r.url().endsWith('/signature')) : null;
      await page.goto(`/aufnahme/${slug}`);
      const email = `sig-${Date.now()}@example.org`;
      await page.getByLabel('Vorname').fill('Sina');
      await page.getByLabel('Nachname').fill(mobile ? 'Mobil' : 'Signum');
      await page.getByLabel('E-Mail').fill(email);
      await page.getByLabel('Straße und Hausnummer').fill('Weg 1');
      await page.getByLabel('Postleitzahl').fill('12345');
      await page.getByLabel('Ort').fill('Musterstadt');
      await page.getByRole('textbox', { name: 'Kontoinhaber:in' }).fill(mobile ? 'Sina Mobil' : 'Sina Signum');
      await page.getByLabel('IBAN').fill('DE02120300000000202051');
      await page.getByLabel(/Satzung/).check();
      await page.waitForTimeout(3100); // forms filled in under three seconds count as bots

      const birthDate = page.getByLabel('Geburtsdatum');
      await page.getByRole('button', { name: 'Antrag abschicken' }).click();
      await expect(birthDate).toHaveAttribute('aria-invalid', 'true');
      await expect(birthDate).toHaveAccessibleDescription('Bitte das Geburtsdatum angeben.');
      await expect(page.getByText('Bitte unterschreib das Lastschriftmandat.')).toBeVisible();
      await birthDate.fill('1990-02-03');
      await expect(birthDate).not.toHaveAttribute('aria-invalid', 'true');

      // Without a signature the form says so before anything is sent.
      await page.getByRole('button', { name: 'Antrag abschicken' }).click();
      await expect(page.getByText('Bitte unterschreib das Lastschriftmandat.')).toBeVisible();

      let signing = page;
      if (session) {
        await expect(page.getByText('Unterschrift Kontoinhaber:in', { exact: true })).toBeVisible();
        await expect(page.locator('canvas')).toHaveCount(0);
        await expect(page.getByRole('button', { name: /auf diesem Gerät|mit Finger oder Stift/i })).toHaveCount(0);
        const { writer } = await (await session).json();
        const url = page.url() + '/unterschrift#' + writer;
        await expect(page.getByAltText('QR-Code zum Unterschreiben')).toHaveAttribute('src', toSvgDataURL(generate(url), { padX: 4, padY: 4 }));
        signing = await browser.newPage({ viewport: { width: 360, height: 740 }, hasTouch: true, colorScheme: 'dark' });
        await signing.goto(page.url());
        await expect(signing.locator('canvas')).toBeVisible();
        await expect(signing.getByRole('button', { name: 'Mit Smartphone unterschreiben' })).toHaveCount(0);
        await signing.goto(url);
        await expect(signing.getByText(/Ich ermächtige/)).toBeVisible();
        await expect(signing.locator('input')).toHaveCount(0);
      } else {
        await expect(page.getByRole('button', { name: 'Mit Smartphone unterschreiben' })).toBeVisible();
      }
      const pad = signing.getByRole('img', { name: 'Unterschrift Kontoinhaber:in', exact: true });
      await pad.scrollIntoViewIfNeeded();
      const box = (await pad.boundingBox())!;
      const pixels = () => pad.evaluate(c => (c as HTMLCanvasElement).toDataURL());
      const blank = await pixels();
      await signing.mouse.move(box.x + 30, box.y + 110);
      await signing.mouse.down();
      for (const [dx, dy] of [[60, -50], [100, 10], [150, -40], [220, 5]] as const) await signing.mouse.move(box.x + 30 + dx, box.y + 110 + dy, { steps: 5 });
      await signing.mouse.up();
      expect(await pixels()).toBe(blank);

      const input = await signing.context().newCDPSession(signing);
      const points = [[30, 110], [90, 60], [130, 120], [180, 70], [250, 115]].map(([dx, dy]) => ({ x: box.x + dx!, y: box.y + dy! }));
      if (mobile) {
        await expect(signing.getByRole('button', { name: 'Unterschrift bestätigen' })).toBeDisabled();
        await input.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [points[0]!] });
        for (const point of points.slice(1)) await input.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point] });
        await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      } else {
        const pen = { pointerType: 'pen', button: 'left', clickCount: 1 } as const;
        await input.send('Input.dispatchMouseEvent', { ...pen, ...points[0]!, type: 'mousePressed', buttons: 1 });
        for (const point of points.slice(1)) await input.send('Input.dispatchMouseEvent', { ...pen, ...point, type: 'mouseMoved', buttons: 1 });
        await input.send('Input.dispatchMouseEvent', { ...pen, ...points.at(-1)!, type: 'mouseReleased' });
      }
      await input.detach();
      expect(await pixels()).not.toBe(blank);
      if (session) {
        await signing.getByRole('button', { name: 'Unterschrift bestätigen' }).click();
        await expect(signing.getByText(/Unterschrift bestätigt/)).toBeVisible();
        await signing.close();
        await expect(page.getByAltText('Erfasste Unterschrift')).toBeVisible();
        await expect(page.getByLabel('E-Mail')).toHaveValue(email);
        await expect(page.getByLabel('IBAN')).toHaveValue('DE02120300000000202051');
      }

      await page.getByRole('button', { name: 'Antrag abschicken' }).click();
      await expect(page.getByRole('heading', { name: 'Danke!' })).toBeVisible();

      const app = ((await (await page.request.get('/api/v1/applications')).json()) as { id: string; data: { email: string }; signedAt: string | null }[]).find((a) => a.data.email === email)!;
      expect(app.signedAt).not.toBeNull();
      const acc = await (await page.request.post(`/api/v1/applications/${app.id}/accept`, { data: {} })).json();
      expect(acc.mandateStatus, JSON.stringify(acc)).toBe('active');
      const files = (await (await page.request.get(`/api/v1/files?memberId=${acc.memberId}`)).json()) as { name: string }[];
      expect(files.map((f) => f.name)).toEqual([expect.stringMatching(/^SEPA-Mandat .+ \(online unterschrieben\)\.pdf$/)]);
    } finally {
      await page.request.patch('/api/v1/organization', { headers: { 'if-match': '*' }, data: { mandateSignature: 'off' } });
    }
  });
}
