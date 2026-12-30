import { expect, test } from '@playwright/test';
import { drawGame, noAccessibilityProblems, PHOTO } from './helpers.ts';

const thing = (name: RegExp) => ({ name });

test('shows an example that a robot has won', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Draw a game, then play it');
  await expect(page.getByText('A robot is playing this drawing.')).toBeVisible({ timeout: 30_000 });
  await noAccessibilityProblems(page);
  await page.getByRole('button', { name: 'Show another' }).click();
  await expect(page.getByRole('img', { name: 'The drawing "The tower"' })).toBeVisible();
  await page.getByRole('button', { name: 'Play it yourself' }).click();
  await expect(page.getByText(/I won in/)).toBeVisible({ timeout: 30_000 });
});

test('makes a game from a photo, and the robot wins it', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Take a photo of a drawing').setInputFiles(PHOTO);
  await expect(page.getByText(/I won in/)).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole('button', thing(/^Treasure, green/))).toHaveCount(5);
  await expect(page.getByRole('button', thing(/^Danger, red/))).toHaveCount(3);
  await expect(page.getByRole('button', thing(/^Ground, black/))).toHaveCount(8);
  await expect(page.getByRole('button', thing(/^Hero, blue/))).toHaveCount(1);
  await noAccessibilityProblems(page);

  await page.getByRole('button', { name: 'Watch the robot' }).click();
  await expect(page.getByText('5 of 5')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole('button', { name: 'Again' })).toBeVisible();
  await noAccessibilityProblems(page);

  await page.getByRole('button', { name: 'Stop' }).click();
  await page.getByRole('button', { name: 'The sheet is cut wrongly' }).click();
  await expect(page.getByRole('heading', { name: 'Move the corners' })).toBeVisible();
});

test('is won with the keys', async ({ page }) => {
  await drawGame(
    page,
    [0.5, 0.82],
    [
      [0.04, 0.88],
      [0.95, 0.88],
    ],
  );
  await expect(page.getByText(/I won in/)).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await page.keyboard.down('ArrowRight');
  await expect(page.getByText(/You won in/)).toBeVisible({ timeout: 30_000 });
  await page.keyboard.up('ArrowRight');
  await expect(page.getByText('1 of 1')).toBeVisible();
});

test('is won with the buttons for thumbs', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Only phones have them.');
  await drawGame(
    page,
    [0.5, 0.82],
    [
      [0.04, 0.88],
      [0.95, 0.88],
    ],
  );
  await expect(page.getByText(/I won in/)).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await noAccessibilityProblems(page);
  for (const [width, height] of [
    [412, 839],
    [863, 360],
    [320, 568],
  ] as const) {
    await page.setViewportSize({ width, height });
    const wide = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(wide).toBeLessThanOrEqual(width);
    // Everything that is needed for playing is on the screen at once.
    for (const name of ['Left', 'Right', 'Jump']) {
      await expect(page.getByRole('button', { name })).toBeInViewport({ ratio: 1 });
    }
    await expect(page.getByRole('img', { name: 'The drawing' })).toBeInViewport({ ratio: 0.99 });
  }
  await page.getByRole('button', { name: 'Right' }).hover();
  await page.mouse.down();
  await expect(page.getByText(/You won in/)).toBeVisible({ timeout: 30_000 });
  await page.mouse.up();
});

test('says where a line is missing, draws it, and then it can be won', async ({ page }) => {
  await drawGame(
    page,
    [0.85, 0.25],
    [
      [0.04, 0.88],
      [0.3, 0.88],
    ],
  );
  await noAccessibilityProblems(page);
  await expect(page.getByText(/I cannot reach one thing\. Draw/)).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: /Draw (it|them) for me/ }).click();
  await expect(page.getByText(/I won in/)).toBeVisible({ timeout: 30_000 });
});

test('starts again when the hero falls down', async ({ page }) => {
  await drawGame(
    page,
    [0.2, 0.62],
    [
      [0.04, 0.88],
      [0.3, 0.88],
    ],
  );
  await expect(page.getByText(/I won in/)).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await page.keyboard.down('ArrowRight');
  await expect(page.getByText('Try 2')).toBeVisible({ timeout: 30_000 });
  await page.keyboard.up('ArrowRight');
  await expect(page.getByText('0 of 1')).toBeVisible();
});

test('has only one hero', async ({ page }) => {
  await drawGame(
    page,
    [0.5, 0.82],
    [
      [0.04, 0.88],
      [0.95, 0.88],
    ],
  );
  await page.getByRole('button', { name: /^Treasure, green/ }).click();
  await page.getByText('Hero', { exact: true }).click();
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByRole('button', { name: /^Hero, green/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Only a picture, blue/ })).toBeVisible();
  await expect(page.getByText(/There is nothing to collect/)).toBeVisible({ timeout: 30_000 });
});

test('changes what a thing does', async ({ page }) => {
  await drawGame(
    page,
    [0.5, 0.82],
    [
      [0.04, 0.88],
      [0.95, 0.88],
    ],
  );
  await page.getByRole('button', { name: /^Treasure, green/ }).click();
  await noAccessibilityProblems(page);
  await page.getByText('Door', { exact: true }).click();
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByRole('button', { name: /^Door, green/ })).toBeVisible();
  await expect(page.getByText(/I won in/)).toBeVisible({ timeout: 30_000 });
});
