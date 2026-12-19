import {test, expect} from '@playwright/test';
import {setupMockRoutes} from '../helpers/api-mocks';
import {showStatsTable} from '../helpers/stats-tables';

/**
 Smoke tests for Profile Viewer (/profile.php)

 These tests verify that the profile page loads without errors and displays
 the auto-loaded demo profile data correctly.

 Profile.ts auto-loads a demo profile from supplemental-data/profile-[DE]Rebecca.json
 */

test.describe('Profile Page (/profile.php)', () => {
	test.beforeEach(async ({page}) => {
		// Track console errors
		const errors: string[] = [];
		page.on('pageerror', error => {
			errors.push(error.message);
		});
		page.on('console', message => {
			if (message.type() === 'error') {
				errors.push(message.text());
			}
		});

		// Store errors on page context for tests to access
		await page.exposeFunction('getErrors', () => errors);

		// Mock API responses for deterministic, fast, offline-capable tests
		await setupMockRoutes(page);
	});

	test('loads without JavaScript errors', async ({page}) => {
		await page.goto('/profile');

		// Wait for the profile to auto-load
		await page.waitForSelector('#profile-nav:not(.d-none)', {timeout: 10_000});

		// Navigate through all tabs to ensure no errors occur
		const tabs = ['fashion', 'syndicates', 'missions', 'achievements', 'stats'];
		for (const tab of tabs) {
			await page.click(`a[data-tab="${tab}"]`);
			await page.waitForSelector(`#${tab}:not(.d-none)`, {timeout: 2000});
		}

		// Check for JavaScript errors
		const errors = await page.evaluate(() => (globalThis as any).getErrors());
		expect(errors).toHaveLength(0);
	});

	test('displays profile information correctly', async ({page}) => {
		await page.goto('/profile');
		await page.waitForSelector('#profile-nav:not(.d-none)', {timeout: 10_000});

		// Verify profile name is displayed
		const profileName = await page.locator('#profile-name').textContent();
		expect(profileName).toBeTruthy();
		expect(profileName).not.toBe('');

		// Verify mastery rank is displayed
		const mrSection = page.locator('#mr');
		await expect(mrSection).toBeVisible();
		const mrText = await mrSection.textContent();
		expect(mrText).toMatch(/Mastery Rank \d+/u);
	});

	test('displays missions table with data', async ({page}) => {
		await page.goto('/profile');
		await page.waitForSelector('#profile-nav:not(.d-none)', {timeout: 10_000});

		// Navigate to Missions tab
		await page.click('a[data-tab="missions"]');
		await page.waitForSelector('#missions:not(.d-none)');

		// Wait for missions table to populate
		await page.waitForSelector('#missions tbody tr', {timeout: 5000});

		// Verify table has mission data
		const rows = await page.locator('#missions tbody tr').all();
		expect(rows.length).toBeGreaterThan(0);

		// Check that first row has mission location and completion count
		const firstRow = rows[0];
		const locationCell = await firstRow.locator('td').first().textContent();
		const completionsColumn = await page.locator('#missions thead th', {hasText: 'Completions'}).evaluate(
			th => [...th.parentElement!.children].indexOf(th),
		);
		const completionsCell = await firstRow.locator('td').nth(completionsColumn).textContent();

		expect(locationCell).toBeTruthy();
		expect(locationCell?.length).toBeGreaterThan(0);
		expect(completionsCell).toMatch(/\d+/u); // Should contain a number
	});

	test('shows Tau mission and enemy names while their exports are missing', async ({page}) => {
		const enemies = [
			{type: '/Lotus/Types/Enemies/TauHighMoon/HMTauDaxHammerLeap/TauDaxJetpackAvatar', kills: 3},
			{type: '/Lotus/Types/Enemies/TauFornax/Sentients/TscAerolyst/TscAerolystLeaderAvatarA', kills: 2},
			{type: '/Lotus/Types/Enemies/TauFornax/Sentients/TscRaspos/TscRasposAvatar', kills: 1},
			{type: '/Lotus/Types/Enemies/TauFornax/Sentients/TscEsoptrolyst/TscEsoptrolystAvatarB', kills: 1},
			{type: '/Lotus/Types/Enemies/TauFornax/Sentients/TscEsoptrolyst/TscEsoptrolystAvatarBQuest', kills: 1},
			{
				type: '/Lotus/Types/Enemies/TauHighMoon/HMTauMountedUnits/HMTauMountedBomber/HMTauDaxMountedBomberCommanderAvatar',
				kills: 1,
			},
		];
		await page.route('**/supplemental-data/profile-*Rebecca.json', async route => {
			const response = await route.fetch();
			const profile = await response.json();
			profile.Results[0].Missions = [{Tag: 'TauNode104', Completes: 3}, {Tag: 'TauNode155', Completes: 2}, {Tag: 'PeritaHub', Completes: 1}];
			profile.Results[0].Affiliations.push(
				{Tag: 'TauFornaxSyndicate', Title: 2, Standing: 27_100},
				{Tag: 'HighMoonSyndicate', Title: 3, Standing: 71_125},
			);
			profile.Results[0].DailyAffiliationGlaive = 0;
			profile.Stats.Enemies = enemies;
			await route.fulfill({response, json: profile});
		});
		await page.addInitScript(() => {
			localStorage.setItem('profile.dataFetchedAt', String(Date.now()));
		});
		await page.goto('/profile');
		await page.click('a[data-tab="missions"]');
		const missions = page.locator('#missions tbody');
		const lounge = missions.getByRole('row').filter({has: page.getByRole('cell', {name: 'Lastbloom Lounge', exact: true})});
		await expect(lounge.getByRole('cell', {name: 'Void Cascade', exact: true})).toBeVisible();
		await expect(lounge.getByRole('cell', {name: 'Survival', exact: true})).toBeVisible();
		const coral = missions.getByRole('row').filter({hasText: 'Coral'});
		await expect(coral.getByRole('cell', {name: 'Harvest', exact: true})).toBeVisible();
		await expect(page.locator('#missions tbody').getByText('World-Seeder Oasis', {exact: true})).toBeVisible();
		await page.getByRole('button', {name: 'Filters', exact: true}).click();
		const region = page.getByRole('group', {name: 'Region'});
		await region.getByRole('button', {name: 'All', exact: true}).first().click();
		await expect(region.getByRole('button', {name: 'Perita', exact: true})).toBeVisible();
		await expect(region.getByRole('button', {name: 'Tau', exact: true})).toHaveCount(0);
		await region.getByRole('button', {name: 'Fornax', exact: true}).click();
		const regionColumn = await page.getByRole('columnheader', {name: 'Region'}).evaluate(th => (th as HTMLTableCellElement).cellIndex);
		await expect(lounge.first().locator('td').nth(regionColumn)).toHaveText('Fornax');
		await expect(lounge.first().getByRole('cell', {name: 'Fornax Drowners', exact: true})).toBeVisible();
		await expect(coral).toHaveCount(0);

		const viewport = page.viewportSize()!;
		await page.setViewportSize({width: 600, height: 800});
		await expect(missions.locator('td:first-child').getByText('Void Cascade', {exact: true}).first()).toBeVisible();
		await page.setViewportSize(viewport);

		await page.getByRole('button', {name: 'Clear filters'}).click();
		const missionFactions = page.locator('#mission-filter-panel [role="group"]').filter({hasText: /^Faction/u});
		const factionOrder = await missionFactions.locator('button[data-value]').evaluateAll(buttons => buttons.map(button => (button as HTMLButtonElement).dataset.value));
		expect(factionOrder.filter(value => ['Grineer', 'Corpus', 'Fornax Drowners', 'Sump Dazannah'].includes(value ?? '')))
			.toEqual(['Grineer', 'Corpus', 'Fornax Drowners', 'Sump Dazannah']);
		await missionFactions.getByRole('button', {name: 'Sump', exact: true}).click();
		await expect(coral.getByRole('cell', {name: 'Sump Dazannah', exact: true})).toBeVisible();
		await expect(lounge).toHaveCount(0);

		await page.click('a[data-tab="syndicates"]');
		const alliance = page.locator('#syndicates .card').filter({hasText: 'Fornax Alliance'});
		await expect(alliance).toContainText('Rank 2 · Feature');
		await expect(alliance).toContainText('Standing: 100 / 44,000');
		const glaive = page.locator('#syndicates .card').filter({hasText: 'Cleaving Glaive'});
		await expect(glaive).toContainText('Rank 3 · Tolerated');
		await expect(glaive).toContainText('Standing: 125 / 70,000');
		await expect(glaive).toContainText('Daily standing left: 0 /');
		await expect(page.locator('#syndicates .card-title').last()).toHaveText('Garrison');

		await page.click('a[data-tab="stats"]');
		await showStatsTable(page, 'enemies', {Stats: {Enemies: enemies}});
		await expect(page.getByRole('cell', {name: 'Sump Marauder'})).toBeVisible();
		await expect(page.getByRole('cell', {name: 'Drowner Aerofolis'})).toBeVisible();
		await expect(page.getByRole('cell', {name: 'Raspos'})).toBeVisible();
		await expect(page.getByRole('cell', {name: 'Hokra-Sten', exact: true})).toBeVisible();
		await expect(page.getByRole('cell', {name: 'Hokra-Sten (Quest)', exact: true})).toBeVisible();
		await expect(page.getByRole('cell', {name: 'Sump Grenadier (Commander)', exact: true})).toBeVisible();
		const enemyFilters = page.locator('#enemy-filter-bar');
		const fornaxFilter = enemyFilters.getByRole('button', {name: 'Fornax', exact: true});
		await fornaxFilter.hover();
		await expect(page.getByRole('tooltip', {name: 'Fornax Drowners'})).toBeVisible();
		const sumpFilter = enemyFilters.getByRole('button', {name: 'Sump', exact: true});
		await sumpFilter.hover();
		await expect(page.getByRole('tooltip', {name: 'Sump Dazannah'})).toBeVisible();
		await sumpFilter.click();
		await expect(page.getByRole('cell', {name: 'Sump Marauder'})).toBeVisible();
		await expect(page.getByRole('cell', {name: 'Drowner Aerofolis'})).toBeHidden();
	});

	test('tab navigation works correctly', async ({page}) => {
		await page.goto('/profile');
		await page.waitForSelector('#profile-nav:not(.d-none)', {timeout: 10_000});

		const tabs = [
			{name: 'fashion', selector: '#fashion'},
			{name: 'missions', selector: '#missions'},
			{name: 'achievements', selector: '#achievements'},
			{name: 'stats', selector: '#stats'},
			{name: 'syndicates', selector: '#syndicates'},
		];

		for (const tab of tabs) {
			await page.click(`a[data-tab="${tab.name}"]`);
			await expect(page.locator(tab.selector)).toBeVisible();
			await expect(page.locator(`a[data-tab="${tab.name}"]`)).toHaveClass(/active/u);

			const otherTabs = tabs.filter(t => t.name !== tab.name);
			for (const other of otherTabs) {
				await expect(page.locator(other.selector)).toBeHidden();
			}
		}
	});
});
