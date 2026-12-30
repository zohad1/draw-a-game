import { expect, test } from '@playwright/test';
import { drawGame, noAccessibilityProblems, PHOTO } from './helpers.ts';

const FLAT = [
  [0.04, 0.88],
  [0.95, 0.88],
] as const;

test('a friend plays the same game from the link', async ({ page, browser }) => {
  await page.goto('/');
  await page.getByLabel('Take a photo of a drawing').setInputFiles(PHOTO);
  await expect(page.getByText(/I won in/)).toBeVisible({ timeout: 60_000 });
  await page.getByLabel('Name of the game').fill('Der Drache 🐉');
  const won = await page.getByText(/I won in/).textContent();
  const link = page.getByLabel('The game is inside of this link');
  await expect(link).toHaveValue(/#.{100}/);
  await page.waitForTimeout(500);
  const address = await link.inputValue();
  // Some messengers cut long links off.
  expect(address.length).toBeLessThan(3000);

  const friend = await (await browser.newContext()).newPage();
  const asked: string[] = [];
  friend.on('request', (request) => asked.push(request.url()));
  await friend.goto(address);
  await expect(friend.getByLabel('Name of the game')).toHaveValue('Der Drache 🐉');
  await expect(friend.getByText(/I won in/)).toHaveText(won ?? '', { timeout: 30_000 });
  await noAccessibilityProblems(friend);
  // The part after # never leaves the browser.
  expect(asked.every((url) => url.startsWith(new URL(address).origin))).toBe(true);
});

test('says so if a link is broken', async ({ page }) => {
  await page.goto('/#VZM7bFxFFIb3');
  await expect(page.getByRole('alert')).toContainText('This link is not complete');
});

test('keeps games on this device until they are thrown away', async ({ page }) => {
  await drawGame(page, [0.5, 0.82], FLAT);
  await expect(page.getByText(/I won in/)).toBeVisible({ timeout: 30_000 });
  await page.getByLabel('Name of the game').fill('My first');
  await page.waitForTimeout(1200);
  await page.getByRole('button', { name: 'Back to the start' }).click();
  await expect(page.getByRole('heading', { name: 'Your games' })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'My first', exact: true }).click();
  await expect(page.getByText(/I won in/)).toBeVisible({ timeout: 30_000 });
  await page.goBack();
  await noAccessibilityProblems(page);
  await page.getByRole('button', { name: 'Throw away: My first' }).click();
  await page.getByRole('button', { name: 'Really throw away: My first' }).click();
  await expect(page.getByRole('heading', { name: 'Your games' })).toBeHidden();
});

test('asks for the corners if it does not see the sheet', async ({ page }) => {
  await page.goto('/');
  // Nothing but a grey wall.
  const wall = await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [800, 600];
    const context = canvas.getContext('2d');
    if (context) {
      context.fillStyle = '#888';
      context.fillRect(0, 0, 800, 600);
    }
    return canvas.toDataURL('image/png').split(',')[1] ?? '';
  });
  await page.getByLabel('Take a photo of a drawing').setInputFiles({
    name: 'wall.png',
    mimeType: 'image/png',
    buffer: Buffer.from(wall, 'base64'),
  });
  await expect(page.getByRole('heading', { name: 'Where is your sheet?' })).toBeVisible({
    timeout: 30_000,
  });
  await noAccessibilityProblems(page);
  const corner = page.getByRole('button', { name: /^Corner top left/ });
  await corner.focus();
  await page.keyboard.press('Shift+ArrowRight');
  await expect(corner).toHaveAttribute('style', /left: 3\.125%/);
  await page.getByRole('button', { name: 'Make it a game' }).click();
  await expect(page.getByText(/I see an empty sheet/)).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeDisabled();
});

test('says so if a file is not a photo', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Take a photo of a drawing').setInputFiles({
    name: 'letter.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('Hello'),
  });
  await expect(page.getByRole('alert')).toContainText('I cannot open this file');
});
