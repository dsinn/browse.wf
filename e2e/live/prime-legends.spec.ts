import {test, expect} from '@playwright/test';
import {setupMockRoutes, MOCK_TIMESTAMP} from '../helpers/api-mocks';

test.beforeEach(async ({page}) => {
	await setupMockRoutes(page, {frozenTime: MOCK_TIMESTAMP});
	await page.goto('/live');
	await expect(page.locator('#prime-legends-items tr').first()).toBeVisible();
});

test('Prime Legends shows offers and Regal Aya prices', async ({page}) => {
	const card = page.locator('#prime-legends-card');
	await expect(card.getByRole('columnheader', {name: 'Offering'})).toBeVisible();
	await expect(card.getByRole('row', {name: 'Misa Prime Syandana 2', exact: true})).toBeVisible();
	await expect(card.getByRole('row', {name: 'Noggle Statue - Frost Prime 1', exact: true})).toBeVisible();
});

test('Prime Legends filters offerings by name and clears the search with X', async ({page}) => {
	const card = page.locator('#prime-legends-card');
	const rows = card.locator('tbody tr:visible');
	const original = await rows.allTextContents();
	await card.getByRole('textbox', {name: 'Search offerings'}).fill('frost');
	await expect(rows).toHaveText(original.filter(text => /frost/iu.test(text)));
	await card.getByRole('button', {name: 'Clear search'}).click();
	await expect(rows).toHaveText(original);
});

test('Prime Legends sorts by cost and name and restores game order', async ({page}) => {
	const card = page.locator('#prime-legends-card');
	await expect(card.locator('table.table-processed')).toBeVisible();
	const rows = card.locator('tbody tr');
	const costs = rows.locator('td:last-child');
	const names = rows.locator('td:first-child');
	const original = await rows.allTextContents();
	const originalCosts = await costs.allTextContents();
	const originalNames = await names.allTextContents();

	await card.getByRole('columnheader', {name: 'Regal Aya cost'}).click();
	await expect(costs).toHaveText(originalCosts.toSorted((a, b) => Number(a) - Number(b)));
	await card.getByRole('columnheader', {name: 'Offering'}).click();
	await expect(names).toHaveText(originalNames.toSorted((a, b) => a.localeCompare(b)));
	await card.getByRole('button', {name: 'Reset sorting by column'}).click();
	await expect(rows).toHaveText(original);
});
