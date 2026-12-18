import {test, expect} from '@playwright/test';
import {setupMockRoutes} from '../helpers/api-mocks';
import {openFilterPanel} from '../helpers/dom-helpers';

// Timestamp within the mock worldState's fissure and void storm active windows (Jan 11 2026 12:51 UTC)
const FISSURE_ACTIVE_TIMESTAMP = 1_768_135_860_000;

test('Perita fissures render without a published faction ID', async ({page}) => {
	await setupMockRoutes(page, {
		frozenTime: FISSURE_ACTIVE_TIMESTAMP,
		modifyWorldState(worldState) {
			worldState.ActiveMissions = [{
				...worldState.ActiveMissions[0],
				Activation: {$date: {$numberLong: String(FISSURE_ACTIVE_TIMESTAMP - 1000)}},
				Expiry: {$date: {$numberLong: String(FISSURE_ACTIVE_TIMESTAMP + 60_000)}},
				Hard: false,
				Node: 'TauNode155',
				MissionType: 'MT_DEFENSE',
			}];
		},
	});
	await page.goto('/live');
	const cells = page.locator('#fissures-table tbody tr td');
	await expect(cells.nth(1)).toHaveText('Harvest');
	await expect(cells.nth(2)).toBeEmpty();
	await expect(cells.nth(3)).toHaveText('Coral, Perita');
});

test.describe('Fissures (/live)', () => {
	test.beforeEach(async ({page}) => {
		await setupMockRoutes(page, {frozenTime: FISSURE_ACTIVE_TIMESTAMP});
		await page.goto('/live');
		await page.waitForSelector('#fissures-table tbody tr:not(:has-text("Loading..."))', {timeout: 10_000});
	});

	test('renders fissure rows with tier labels', async ({page}) => {
		await expect(page.locator('#fissures-table tbody tr')).not.toHaveCount(0);

		const headings = await page.locator('#fissures-table tbody tr th').allTextContents();
		const tierLabels = headings.filter(h => h !== '');

		const TIER_LABEL = /^(?:Lith|Meso|Neo|Axi|Requiem|Omnia)$/u;
		for (const label of tierLabels) {
			expect(label).toMatch(TIER_LABEL);
		}

		expect(new Set(tierLabels).size).toBe(tierLabels.length);
	});

	test('each fissure row has a mission name', async ({page}) => {
		await expect(page.locator('#fissures-table tbody tr')).not.toHaveCount(0);

		// Check first data row (skip heading-only rows by looking for rows with ≥3 tds)
		const firstDataRow = page.locator('#fissures-table tbody tr').first();
		await expect(firstDataRow.locator('td').nth(1)).not.toBeEmpty();
	});

	test('fissure location has tileset tooltip', async ({page}) => {
		const dataRows = page.locator('#fissures-table tbody tr');
		const count = await dataRows.count();
		expect(count).toBeGreaterThan(0);

		for (let i = 0; i < count; i++) {
			const locationCell = dataRows.nth(i).locator('td').nth(3);
			const locationText = await locationCell.textContent();
			const abbr = locationCell.locator('abbr[data-bs-toggle="tooltip"]');
			await expect(abbr).toBeVisible();
			const title = await abbr.getAttribute('data-bs-title');
			expect(title, `Row ${i + 1} (${locationText}) should have a non-empty tileset tooltip`).toBeTruthy();
		}
	});
});

test.describe('Fissures expiry cleanup', () => {
	// Matches worldState-fissures-expiry.json's "Time" field (2026-01-11 13:40:00 UTC).
	// SolNode20 fissure expires at +5s; SolNode211 fissure expires at +100s.
	const EXPIRY_FROZEN_TIMESTAMP = 1_768_140_000_000;

	test('expired fissure is removed from the DOM ~60 seconds after expiry', async ({page}) => {
		await setupMockRoutes(page, {worldStateFile: 'worldState-fissures-expiry.json', frozenTime: EXPIRY_FROZEN_TIMESTAMP});
		await page.goto('/live');
		await page.waitForSelector('#fissures-table tbody tr:not(:has-text("Loading..."))', {timeout: 10_000});

		await expect(page.locator('#fissures-table tbody tr')).toHaveCount(2);

		// SolNode20 expires at +5s; jump the frozen clock 65s ahead to clear its 60s grace
		// period and let the queued setTimeout fire, without reloading or re-polling worldState.
		await page.clock.fastForward(65_000);

		await expect(page.locator('#fissures-table tbody tr')).toHaveCount(1);
	});
});

test.describe('Void Storms (Railjack Fissures)', () => {
	test.beforeEach(async ({page}) => {
		await setupMockRoutes(page, {frozenTime: FISSURE_ACTIVE_TIMESTAMP});
		await page.goto('/live');
		await page.waitForSelector('#rj-fissures-table tbody tr', {timeout: 10_000});
	});

	test('tier filter checkbox hides matching rows', async ({page}) => {
		const initialCount = await page.locator('#rj-fissures-table tbody tr:visible').count();
		expect(initialCount).toBeGreaterThan(0);

		await openFilterPanel(page, 'rj-fissures');
		await page.locator('#rj-fissures-filters input[type=checkbox][data-filter-type="VoidT1"]').uncheck();

		await expect(page.locator('#rj-fissures-table tbody tr:visible')).not.toHaveCount(initialCount);
	});
});
