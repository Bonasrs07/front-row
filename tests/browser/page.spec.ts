import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/** Opens the page and makes sure a stream is running. */
async function live(page: Page) {
  await page.goto('/');
  const again = page.getByRole('button', { name: 'Start another stream' });
  await expect(page.getByRole('button', { name: 'Send a gift' }))
    .toBeEnabled({ timeout: 10_000 })
    .catch(() => again.click());
  await expect(page.getByRole('button', { name: 'Send a gift' })).toBeEnabled();
}

test('what one screen sends shows on the others', async ({ page, context }) => {
  await live(page);
  const overlay = await context.newPage();
  await overlay.goto('/overlay/');
  const guest = await page.locator('.part strong').first().innerText();
  await expect
    .poll(
      async () => {
        for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Send a gift' }).click();
        return overlay.getByRole('list', { name: 'Ranking' }).innerText();
      },
      { timeout: 20_000 },
    )
    .toContain(`${guest},`);
  await expect(page.locator('.strip.you')).toContainText(guest);
  await expect(page.getByText(/in place \d/)).toBeVisible();
});

test('the overlay is only the board, on a transparent page', async ({ page }) => {
  await live(page);
  await page.goto('/overlay/');
  await expect(page.locator('.strip')).toHaveCount(5, { timeout: 10_000 });
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgba(0, 0, 0, 0)');
  await expect(page.getByRole('button')).toHaveCount(0);
});

test('comes back by itself when the connection closes', async ({ page }) => {
  await page.addInitScript(keepSockets);
  await live(page);
  await page.evaluate(() => (window as any).sockets[0].close());
  await expect(page.getByRole('status')).toHaveText('The connection dropped. Trying again.');
  await expect(page.getByRole('status')).toContainText('Live');
});

test('notices a connection that died without a word', async ({ page }) => {
  await page.addInitScript(keepSockets);
  await live(page);
  await page.evaluate(() => {
    (window as any).sockets[0].onmessage = null; // It stays open and nothing arrives.
  });
  await expect(page.getByRole('status')).toHaveText('The connection dropped. Trying again.', { timeout: 8000 });
  await expect(page.getByRole('status')).toContainText('Live');
});

/** Lets a test reach the connections that the page opens. */
function keepSockets() {
  const sockets: WebSocket[] = ((window as any).sockets = []);
  const Real = window.WebSocket;
  window.WebSocket = class extends Real {
    constructor(...args: ConstructorParameters<typeof Real>) {
      super(...args);
      sockets.push(this);
    }
  };
}

test('no accessibility problems, no sideways scroll, no errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  await live(page);
  await page.getByRole('button', { name: 'Comment' }).click();
  await expect(page.getByText(/in place \d/)).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});
