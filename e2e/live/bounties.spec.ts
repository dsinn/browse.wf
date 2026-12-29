import {test, expect} from '@playwright/test';
import {setupMockRoutes} from '../helpers/api-mocks';
import {openFilterPanel} from '../helpers/dom-helpers';

test.describe('Live Page - Bounties Card', () => {
	test.beforeEach(async ({page}) => {
		await setupMockRoutes(page);
		await page.goto('/live');
		await expect(page.locator('#bounties-body')).toBeVisible({timeout: 10_000});
	});

	test('configuration filters the rendered bounty tiers and mission types', async ({page}) => {
		await openFilterPanel(page, 'bounties');
		await page.locator('#bounty-filter-EntratiLabSyndicate').selectOption('4');
		await expect(page.locator('#EntratiLabSyndicate-table tr:visible')).toHaveCount(2);
		await page.locator('[data-bounty-syndicate="EntratiLabSyndicate"][data-filter-type="MT_EXTERMINATION"]').uncheck();
		await expect(page.locator('#EntratiLabSyndicate-table tr:visible')).toHaveCount(1);
	});

	test('CSS visibility filters show the empty card message when no bounties remain', async ({page}) => {
		await openFilterPanel(page, 'bounties');
		await page.locator('#bounty-filter-ZarimanSyndicate').selectOption('-1');
		await page.locator('#bounty-filter-EntratiLabSyndicate').selectOption('-1');
		await page.locator('#bounty-filter-HexSyndicate').selectOption('-1');
		await expect(page.locator('.bounties-all-hidden')).toBeHidden();
		await page.locator('#bounty-filter-deimos').uncheck();
		await expect(page.locator('#deimos-bounty-row')).toBeHidden();
		await expect(page.locator('.bounties-all-hidden')).toBeVisible();
	});

	test('syndicate bounties support daily completion', async ({page}) => {
		const checkbox = page.locator('#EntratiLabSyndicate-name .completion-check');
		await checkbox.click();
		await expect(checkbox.locator('.bi-check-square')).toBeVisible();
	});
});
