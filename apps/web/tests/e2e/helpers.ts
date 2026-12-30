import { fileURLToPath } from 'node:url';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

export const PHOTO = fileURLToPath(new URL('./photo.jpg', import.meta.url));

export async function noAccessibilityProblems(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0]?.html}`)).toEqual([]);
}

export type Spot = readonly [number, number];

/** Draws with the mouse. Places are parts of the sheet, from 0 to 1. */
export async function draw(page: Page, pen: RegExp, lines: readonly (readonly Spot[])[]) {
  await page.locator('label', { hasText: pen }).click();
  const box = await page.getByRole('img', { name: 'The sheet. Draw' }).boundingBox();
  if (!box) throw new Error('There is no sheet.');
  const to = ([x, y]: Spot) => [box.x + x * box.width, box.y + y * box.height] as const;
  for (const [first, ...rest] of lines) {
    await page.mouse.move(...to(first as Spot));
    await page.mouse.down();
    for (const spot of rest) await page.mouse.move(...to(spot), { steps: 6 });
    await page.mouse.up();
  }
}

export const round = (x: number, y: number, r: number): Spot[] =>
  Array.from({ length: 13 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2;
    return [x + Math.cos(a) * r, y + Math.sin(a) * r * 1.415] as const;
  });

/** A hero on the left, ground, and a treasure at this place. */
export async function drawGame(page: Page, treasure: Spot, ground: readonly Spot[]) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Draw here' }).click();
  await draw(page, /^Black/, [ground]);
  await draw(page, /^Blue/, [round(0.12, 0.8, 0.035)]);
  await draw(page, /^Green/, [round(...treasure, 0.02)]);
  await page.getByRole('button', { name: 'Make it a game' }).click();
}
