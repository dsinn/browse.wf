import {test, expect} from '@playwright/test';
import {setupMockRoutes} from '../helpers/api-mocks';

/**
 E2E tests for the syndicates tab on /profile.php.

 Uses the auto-loaded [DE]Rebecca demo profile.
 */

test.describe('Syndicates tab (/profile.php)', () => {
	test.beforeEach(async ({page}) => {
		await setupMockRoutes(page);
		await page.goto('/profile');
		await page.waitForSelector('#profile-nav:not(.d-none)', {timeout: 10_000});
		await page.click('a[data-tab="syndicates"]');
		await page.waitForSelector('#syndicates:not(.d-none)');
	});

	test('shows card details and uses exported and fallback logo sources', async ({page}) => {
		const cards = page.locator('#syndicates .card');
		await expect(cards).not.toHaveCount(0);
		await expect(cards.locator('img[src$="/FactionSigilJudge.png"]')).toHaveCount(1);
		await expect(cards.locator('img[src="src/assets/syndicates/fornax-alliance.svg"]')).toHaveCount(1);

		for (const card of await cards.all()) {
			await expect(card.locator('h5.card-title')).not.toBeEmpty();
			await expect(card.locator('h6.card-subtitle')).toContainText('Rank');
			await expect(card.locator('p.card-text')).toContainText('Standing:');
		}
	});

	test('most cards have a progress bar', async ({page}) => {
		const cards = page.locator('#syndicates .card');
		const bars = page.locator('#syndicates .card .progress');
		const cardCount = await cards.count();
		const barCount = await bars.count();
		expect(barCount).toBeGreaterThanOrEqual(Math.floor(cardCount * 3 / 4));
	});
});
