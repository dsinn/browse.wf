import {expect, test} from '@playwright/test';
import {setupMockRoutes} from '../helpers/api-mocks';

test('refreshes world state after a long clock jump before the minute poll is due', async ({page}) => {
	let nextSnapshot = '';
	await setupMockRoutes(page, {
		modifyWorldState(worldState) {
			nextSnapshot = JSON.stringify({...worldState, wakeRefresh: true});
		},
	});
	await page.goto('/live');
	await expect.poll(async () => page.evaluate(() => Boolean(Reflect.get(window, 'worldState')))).toBe(true);
	expect(await page.evaluate(() => document.visibilityState)).toBe('visible');

	let refreshes = 0;
	await page.route('**/worldState', async route => {
		refreshes += 1;
		await route.fulfill({contentType: 'application/json', body: nextSnapshot});
	});

	await page.clock.runFor(2000);
	await page.clock.fastForward(10_000);
	expect(refreshes).toBe(0);
	await page.clock.fastForward(20_000);
	await expect.poll(async () => page.evaluate(() => Reflect.get(window, 'worldState')?.wakeRefresh)).toBe(true);
	expect(refreshes).toBe(1);

	await page.clock.runFor(30_000);
	await expect.poll(() => refreshes).toBe(2);
});
