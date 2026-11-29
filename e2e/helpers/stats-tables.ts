import {expect, type Page} from '@playwright/test';

const TABLES = {
	equipment: {tbody: '#equipment-stats', entries: (profile: any): unknown[] => profile.Stats.Weapons},
	enemies: {tbody: '#enemy-stats', entries: (profile: any): unknown[] => profile.Stats.Enemies},
};

/**
 Opens the Stats > Equipment or Enemies sub-tab and waits for its table to be built for `profile`.

 Those tables are built when their sub-tab is first shown (see src/profile/deferred-render.ts), so until then they can
 still hold the rows of the profile shown before the fetch. A table is built for `profile` once it has a row for each of
 its entries and every row has been sorted into a category, which happens in the same step as its filter bar and totals.
 */
export async function showStatsTable(page: Page, subtab: keyof typeof TABLES, profile: any): Promise<void> {
	const {tbody, entries} = TABLES[subtab];
	await page.click(`a[data-subtab="${subtab}"]`);
	await expect(page.locator(`${tbody} tr`)).toHaveCount(entries(profile).length);
	await expect(page.locator(`${tbody} tr:not([data-category])`)).toHaveCount(0);
}
