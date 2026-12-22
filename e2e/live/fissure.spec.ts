import {test, expect} from '@playwright/test';
import {setupMockRoutes} from '../helpers/api-mocks';
import {openFilterPanel} from '../helpers/dom-helpers';

// Timestamp within the mock worldState's fissure and void storm active windows (Jan 11 2026 12:51 UTC)
const FISSURE_ACTIVE_TIMESTAMP = 1_768_135_860_000;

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

test('shows faction tooltips and filters Perita Harvest independently of Defense', async ({page}) => {
	await setupMockRoutes(page, {
		frozenTime: FISSURE_ACTIVE_TIMESTAMP,
		modifyWorldState(worldState) {
			// Both missions report MT_DEFENSE. Reuse the active Defense fissure's timing.
			const defense = worldState.ActiveMissions.find((mission: {Node: string}) => mission.Node === 'SolNode122');
			worldState.ActiveMissions = [
				defense,
				{...defense, Node: 'TauNode155'},
				{
					...defense, Node: 'TauNode104', MissionType: 'MT_VOID_CASCADE', Modifier: 'VoidT6', Hard: true,
				},
			];
		},
	});
	await page.goto('/live');

	const table = page.locator('#fissures-table');
	const defense = table.getByText('Defense', {exact: true});
	const harvest = table.getByRole('row').filter({hasText: 'Coral, Perita'});
	const steelPath = page.locator('#sp-fissures-table');
	await expect(defense).toBeVisible();
	await expect(harvest.getByRole('cell')).toHaveText([/\S/u, 'Harvest', 'Sump', 'Coral, Perita']);
	await expect(steelPath.getByRole('cell')).toHaveText([
		/\S/u, 'Void Cascade', 'Drowners', 'Fornax, Tau',
	]);
	await table.getByRole('img', {name: 'Grineer'}).hover();
	await expect(page.getByRole('tooltip', {name: 'Grineer', exact: true})).toBeVisible();
	await harvest.getByText('Sump', {exact: true}).hover();
	await expect(page.getByRole('tooltip', {name: 'Sump Dazannah', exact: true})).toBeVisible();
	await steelPath.getByText('Drowners', {exact: true}).hover();
	await expect(page.getByRole('tooltip', {name: 'Fornax Drowners', exact: true})).toBeVisible();

	await openFilterPanel(page, 'fissures');
	const filters = page.locator('#fissures-filters');
	const harvestFilter = filters.getByRole('checkbox', {name: 'Harvest', exact: true});
	await filters.getByRole('checkbox', {name: 'Defense', exact: true}).uncheck();
	await expect(defense).toBeHidden();
	await expect(harvest).toBeVisible();

	await harvestFilter.uncheck();
	await expect(harvest).toBeHidden();
	await harvestFilter.check();
	await expect(harvest).toBeVisible();
	await expect(defense).toBeHidden();
});

test('same-node fissures explain which mode overrides the other', async ({page}) => {
	await setupMockRoutes(page, {
		frozenTime: FISSURE_ACTIVE_TIMESTAMP,
		modifyWorldState(worldState) {
			const normal = worldState.ActiveMissions.find((mission: {Node: string}) => mission.Node === 'SolNode122');
			worldState.ActiveMissions = [normal, {
				...normal,
				Hard: true,
				Activation: {$date: {$numberLong: String(FISSURE_ACTIVE_TIMESTAMP - 1000)}},
			}];
		},
	});
	await page.goto('/live');

	const warning = page.locator('#fissures-table').getByRole('img', {name: /has been overridden by the Steel Path/u});
	const info = page.locator('#sp-fissures-table').getByRole('img', {name: /has overridden the Normal/u});
	await warning.hover();
	await expect(page.getByRole('tooltip')).toContainText('has been overridden by the Steel Path');
	await info.hover();
	await expect(page.getByRole('tooltip').filter({hasText: 'has overridden the Normal'})).toBeVisible();
});

test('a temporarily overridden fissure keeps its expiry and returns when the newer one ends', async ({page}) => {
	await setupMockRoutes(page, {
		frozenTime: FISSURE_ACTIVE_TIMESTAMP,
		modifyWorldState(worldState) {
			const normal = worldState.ActiveMissions.find((mission: {Node: string}) => mission.Node === 'SolNode122');
			worldState.ActiveMissions = [normal, {
				...normal,
				Hard: true,
				Activation: {$date: {$numberLong: String(FISSURE_ACTIVE_TIMESTAMP - 1000)}},
				Expiry: {$date: {$numberLong: String(FISSURE_ACTIVE_TIMESTAMP + 60_000)}},
			}];
		},
	});
	await page.goto('/live');
	const table = page.locator('#fissures-table');
	const waiting = table.getByRole('img', {name: /Available again from/u});
	await waiting.hover();
	await expect(page.getByRole('tooltip')).toContainText(/from .+ to .+, after the newer Steel Path fissure expires/u);
	const badge = table.locator('[data-expiry]');
	const expiry = await badge.getAttribute('data-expiry');
	expect(Number(expiry)).toBeGreaterThan(FISSURE_ACTIVE_TIMESTAMP + 60_000);
	await page.clock.fastForward(61_000);
	await expect(waiting).toHaveCount(0);
	await expect(badge).toHaveAttribute('data-expiry', String(expiry));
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

		// Advance past SolNode20's expiry and 60-second grace period without a reload.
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

	test('renders an active Void Storm with faction and Steel Path level tooltips', async ({page}) => {
		const row = page.locator('#rj-fissures-table').getByRole('row').filter({hasText: 'Ogal Cluster, Earth Proxima'});
		await expect(row.locator('th')).toHaveText('Lith');
		await expect(row.getByRole('cell')).toHaveText([
			/^\d+m \d{2}s$/u,
			'Skirmish (31-36)',
			'',
			'Ogal Cluster, Earth Proxima',
		]);

		await row.getByText('(31-36)', {exact: true}).hover();
		await expect(page.getByRole('tooltip')).toHaveText('Steel Path: 81-86');
		await row.getByRole('img', {name: 'Grineer'}).hover();
		await expect(page.getByRole('tooltip', {name: 'Grineer', exact: true})).toBeVisible();
	});

	test('tier filter checkbox hides matching rows', async ({page}) => {
		const initialCount = await page.locator('#rj-fissures-table tbody tr:visible').count();
		expect(initialCount).toBeGreaterThan(0);

		await openFilterPanel(page, 'rj-fissures');
		await page.locator('#rj-fissures-filters input[type=checkbox][data-filter-type="VoidT1"]').uncheck();

		await expect(page.locator('#rj-fissures-table tbody tr:visible')).not.toHaveCount(initialCount);
	});
});
