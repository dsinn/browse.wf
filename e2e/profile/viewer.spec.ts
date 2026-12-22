import {readFileSync} from 'node:fs';
import {test, expect} from '@playwright/test';
import {mockExportData, setupMockRoutes} from '../helpers/api-mocks';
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

	test('renders Tau fallbacks in Missions, Syndicates, and Enemies', async ({page}) => {
		await mockExportData(page, ['ExportRegions']);
		await page.route('**/warframe-public-export-plus/ExportSyndicates.json', async route => {
			const response = await route.fetch();
			const syndicates = await response.json();
			delete syndicates.TauFornaxSyndicate;
			delete syndicates.HighMoonSyndicate;
			await route.fulfill({json: syndicates});
		});
		await page.route('**/warframe-public-export-plus/ExportEnemies.json', async route => route.fulfill({json: {avatars: {}}}));

		const profile = JSON.parse(readFileSync(new URL('../../test/profile/getProfileViewingData-empty.json', import.meta.url), 'utf8'));
		const {profileAdditions} = JSON.parse(readFileSync(new URL('../../test/profile/getProfileViewingData-update-45.json', import.meta.url), 'utf8'));
		Object.assign(profile.Results[0], {
			Missions: [{Tag: 'TauNode104', Completes: 3}, {Tag: 'TauNode155', Completes: 2}],
			Affiliations: [{Tag: 'HighMoonSyndicate', Title: 3, Standing: 71_125}],
			DailyAffiliationGlaive: profileAdditions.Results[0].DailyAffiliationGlaive,
		});
		profile.Stats.Enemies = [
			{type: '/Lotus/Types/Enemies/TauHighMoon/HMTauDaxHammerLeap/TauDaxJetpackAvatar', kills: 3},
		];

		await page.addInitScript(data => {
			localStorage.setItem('profile.data', JSON.stringify(data));
			localStorage.setItem('profile.dataFetchedAt', String(Date.now()));
		}, profile);
		await page.goto('/profile');

		await page.click('a[data-tab="missions"]');
		const missions = page.locator('#missions tbody');
		const cascade = missions.getByRole('row', {name: /Lastbloom Lounge.*Void Cascade/u});
		const coral = missions.getByRole('row', {name: /Coral.*Sump Dazannah.*Harvest/u});
		await expect(cascade).toBeVisible();
		await expect(coral).toBeVisible();
		await page.getByRole('button', {name: 'Filters', exact: true}).click();
		const region = page.getByRole('group', {name: 'Region'});
		await region.getByRole('button', {name: 'All', exact: true}).click();
		await region.getByRole('button', {name: 'Fornax', exact: true}).click();
		await expect(cascade).toBeVisible();
		await expect(coral).toBeHidden();

		await page.click('a[data-tab="syndicates"]');
		const syndicates = page.locator('#syndicates');
		const fornax = syndicates.locator('.card', {hasText: 'Fornax Alliance'});
		await expect(fornax).toContainText('Rank 0');
		await expect(syndicates.locator('.card', {hasText: 'Cleaving Glaive'})).toContainText('Daily standing left: 0 /');

		await page.click('a[data-tab="stats"]');
		await showStatsTable(page, 'enemies', profile);
		const enemy = page.locator('#enemy-stats').getByRole('row', {name: /Sump Marauder/u});
		await expect(enemy).toHaveAttribute('data-category', 'Sump Dazannah');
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
