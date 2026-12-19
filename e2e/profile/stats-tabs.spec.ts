import * as path from 'node:path';
import * as fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {test, expect, type Page} from '@playwright/test';
import {setupMockRoutes} from '../helpers/api-mocks';
import {simulateLoggedIn} from '../helpers/cloud-sync-mocks';
import {showStatsTable} from '../helpers/stats-tables';
import {TEST_FRONT_PROXY_BASE_URL} from '../../test/helpers/test-constants';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const proxyHost = new URL(TEST_FRONT_PROXY_BASE_URL).host;
const hashParameters = (url: string) => new URLSearchParams(new URL(url).hash.slice(1));
const loadFixture = (name: string) => JSON.parse(fs.readFileSync(path.join(__dirname, '../../test/profile', name), 'utf8'));
// A real profile, and one with nothing in it (the way worldState-empty-events.json is a world state with no events)
const profileData = loadFixture('getProfileViewingData.html');
const emptyProfileData = loadFixture('getProfileViewingData-empty.json');

async function openProfile(page: Page, profile: unknown): Promise<void> {
	await setupMockRoutes(page);
	await simulateLoggedIn(page);

	await page.route(`**/${proxyHost}/profile*`, route => {
		const nextFetchAvailableAt = new Date(Date.now() + (23 * 60 * 60 * 1000)).toISOString();
		void route.fulfill({
			status: 200,
			contentType: 'application/json',
			body: JSON.stringify({nextFetchAvailableAt, profile}),
		});
	});

	await page.goto('/profile');
	await page.waitForSelector('#steps:not(.d-none)');
	await expect(page.locator('#steps')).not.toHaveClass(/manual-flow/u);
	await page.selectOption('#platform-select', 'pc');
	await page.fill('#account-id', '55540360384632532d7b23c6');
	await page.dispatchEvent('#account-id', 'input');
	await expect(page.locator('#step2-container')).toHaveClass(/complete/u, {timeout: 5000});
	await page.click('button:has-text("Fetch Profile")');
	await expect(page.locator('#step2-container')).toHaveClass(/complete/u, {timeout: 5000});
}

// The table-sort-js script loads asynchronously and marks a table once it can sort it
async function waitForSortableTable(page: Page, bodySelector: string): Promise<void> {
	await expect(page.locator(`table:has(${bodySelector})`)).toHaveClass(/table-processed/u);
}

// The number in each Missions row's cell in a column, in the order shown: its sort value, or else its text
async function readMissionColumn(page: Page, header: string): Promise<number[]> {
	return page.evaluate(name => {
		const index = [...document.querySelectorAll('#missions thead th')].findIndex(th => th.textContent === name);
		return [...document.querySelectorAll<HTMLTableRowElement>('#missions tbody tr')]
			.map(tr => Number(tr.cells[index].dataset.sort ?? tr.cells[index].textContent?.replaceAll(',', '')));
	}, header);
}

// The completions of the Missions rows that are not hidden, by a filter for instance
async function readShownMissionCompletions(page: Page): Promise<number[]> {
	return page.evaluate(() => {
		const headers = [...document.querySelectorAll('#missions thead th')];
		const index = headers.findIndex(th => th.textContent === 'Completions');
		const rows = [...document.querySelectorAll<HTMLTableRowElement>('#missions tbody tr:not([hidden])')];
		return rows.map(tr => Number((tr.cells[index].textContent ?? '').replaceAll(',', '')));
	});
}

// The ability table's rows, with each one's rank, casts, Warframe and slot
async function readAbilityRows(page: Page) {
	return page.evaluate(() =>
		[...document.querySelectorAll<HTMLTableRowElement>('#ability-stats tr')].map(tr => ({
			rank: tr.cells[0].textContent,
			casts: Number((tr.cells[3].textContent ?? '').replaceAll(',', '')),
			owner: tr.cells[1].textContent ?? '',
			slot: tr.cells[2].querySelector<HTMLElement>('.ability-slot')?.getAttribute('aria-label') ?? '',
		})));
}

// The categories of the ability rows the filter leaves shown
async function readShownAbilityCategories(page: Page) {
	return page.evaluate(() =>
		[...document.querySelectorAll<HTMLTableRowElement>('#ability-stats tr')]
			.filter(tr => getComputedStyle(tr).display !== 'none')
			.map(tr => tr.dataset.category));
}

// The kills in the aggregate table's total row, and the kills summed over the entry table's shown rows
async function readKillTotals(page: Page, container: string, entries: string): Promise<[number, number]> {
	return page.evaluate(([containerSelector, entriesSelector]) => {
		const toNumber = (text: string | undefined) => Number((text ?? '').replaceAll(',', ''));
		const entryTable = document.querySelector(entriesSelector)!.closest('table')!;
		const killsIndex = [...entryTable.querySelectorAll(':scope thead th')].findIndex(th => th.textContent === 'Kills');
		const aggregateTable = document.querySelector(`${containerSelector} table`)!;
		const aggregateKillsIndex = [...aggregateTable.querySelectorAll(':scope thead th')]
			.findIndex(th => th.textContent === 'Kills');
		const shownRows = [...document.querySelectorAll<HTMLTableRowElement>(`${entriesSelector} tr`)]
			.filter(row => getComputedStyle(row).display !== 'none');
		return [
			toNumber(aggregateTable.querySelector(':scope tfoot tr')!.children[aggregateKillsIndex].textContent),
			shownRows.reduce((sum, row) => sum + toNumber(row.children[killsIndex].textContent), 0),
		];
	}, [container, entries]);
}

// What the rank column of a table of the given length shows: 1, 2, 3 and so on
const expectedRanks = (length: number) => Array.from({length}, (_, i) => String(i + 1));
const toCounts = (cells: string[]) => cells.map(cell => Number(cell.replaceAll(',', '')));
const sortedAscending = (values: number[]) => [...values].sort((a, b) => a - b);
const areAllBlank = (cells: string[]) => cells.every(cell => cell === '—');

test.describe('Profile Stats sub-tabs and extra tabs', () => {
	test.beforeEach(async ({page}) => {
		await openProfile(page, profileData);
	});

	test.describe('Stats sub-tabs', () => {
		test.beforeEach(async ({page}) => {
			await page.click('a[data-tab="stats"]');
			await expect(page.locator('#stats')).toBeVisible();
		});

		test('open on the overview, and show only the panel of the link that is clicked', async ({page}) => {
			await expect(page.locator('#stats-overview')).toBeVisible();
			for (const panel of ['equipment', 'enemies', 'abilities', 'missions', 'races']) {
				await expect(page.locator(`#stats-${panel}`)).toBeHidden();
			}

			for (const subtab of ['equipment', 'enemies', 'abilities', 'missions', 'races', 'overview']) {
				await page.click(`a[data-subtab="${subtab}"]`);

				await expect(page.locator(`#stats-${subtab}`)).toBeVisible();
				await expect(page.locator(`a[data-subtab="${subtab}"]`)).toHaveClass(/active/u);
				await expect(page.locator('.stats-panel:visible')).toHaveCount(1);
			}
		});

		test('record the sub-tab in the URL hash', async ({page}) => {
			await page.click('a[data-subtab="abilities"]');

			await expect.poll(() => hashParameters(page.url()).get('sub')).toBe('abilities');
			expect(hashParameters(page.url()).get('tab')).toBe('stats');
		});

		test('have an overview with the extra sections and the focus left today', async ({page}) => {
			const extra = page.locator('#stats-overview-extra');
			await expect(extra).toContainText('Combat & Collection');
			await expect(extra).toContainText('Overall Accuracy');
			await expect(extra).toContainText('Eidolons');
			await expect(extra).toContainText('Trials');
			await expect(extra).toContainText('Event Scores & Minigames');
			await expect(page.locator('#stat-DailyFocus')).toContainText('Focus Left Today');
		});
	});

	test.describe('Abilities', () => {
		test.beforeEach(async ({page}) => {
			await page.click('a[data-tab="stats"]');
			await page.click('a[data-subtab="abilities"]');
		});

		test('re-orders by a column when its heading is clicked, renumbering the ranks and keeping each Warframe\'s abilities in slot order', async ({page}) => {
			await waitForSortableTable(page, '#ability-stats');
			const casts = page.locator('table:has(#ability-stats) th', {hasText: 'Casts'});
			const direction = (values: number[]) => {
				const isAscending = values.every((value, i) => i === 0 || value >= values[i - 1]);
				const isDescending = values.every((value, i) => i === 0 || value <= values[i - 1]);
				return isAscending ? 'ascending' : (isDescending ? 'descending' : 'unsorted');
			};

			await casts.click();
			const first = await readAbilityRows(page);
			expect(first.length).toBeGreaterThan(1);
			expect(first.map(row => row.rank)).toEqual(first.map((_, i) => String(i + 1)));
			const firstDirection = direction(first.map(row => row.casts));
			expect(firstDirection).not.toBe('unsorted');

			await casts.click();
			const second = await readAbilityRows(page);
			expect(second.map(row => row.rank)).toEqual(second.map((_, i) => String(i + 1)));
			expect(direction(second.map(row => row.casts))).toBe(firstDirection === 'ascending' ? 'descending' : 'ascending');

			// Sorting by the Warframe column keeps each Warframe's abilities in slot order, even after sorting by casts
			await page.locator('table:has(#ability-stats) th', {hasText: 'Warframe'}).click();

			const rows = await readAbilityRows(page);

			const owners = rows.map(row => row.owner);
			expect(owners).toEqual([...owners].sort((a, b) => a.localeCompare(b, undefined, {numeric: true})));

			let checked = 0;
			for (const [i, row] of rows.entries()) {
				const previous = rows[i - 1];
				if (row.owner !== previous?.owner || !row.slot || !previous.slot) {
					continue;
				}

				expect(row.slot > previous.slot, `${row.owner}: ${previous.slot} then ${row.slot}`).toBe(true);
				checked++;
			}

			expect(checked, 'at least one Warframe with several abilities').toBeGreaterThan(0);
		});

		test('filters by category', async ({page}) => {
			const button = page.locator('#ability-filter-bar button[data-filter="Operator"]');
			await button.click();

			const categories = await readShownAbilityCategories(page);
			expect(categories.length).toBeGreaterThan(0);
			expect(new Set(categories)).toEqual(new Set(['Operator']));
		});
	});

	test('shows the marks, the race scores, the mission high scores and the daily standing', async ({page}) => {
		// The fixture has death marks, and the Zanuka Hunter and Grustrag Three after the player
		await expect(page.locator('#marks')).toBeVisible();
		await expect(page.locator('#marks')).toContainText('Marked by: Stalker, Zanuka Hunter, The Grustrag Three');

		await page.click('a[data-tab="stats"]');
		await page.click('a[data-subtab="races"]');
		await expect(page.locator('#stats-races')).toBeVisible();
		await expect(page.locator('#race-stats tr')).toHaveCount(Object.keys(profileData.Stats.Races).length);
		await expect(page.locator('#race-stats tr').first()).toContainText('Orb Vallis');

		await page.click('a[data-tab="missions"]');
		await expect(page.locator('#missions thead th', {hasText: 'High Score'})).toBeVisible();
		const scores = await readMissionColumn(page, 'High Score');
		expect(scores.some(score => score > 0)).toBe(true);

		await page.click('a[data-tab="syndicates"]');
		const cap = (16_000 + (500 * profileData.Results[0].PlayerLevel)).toLocaleString();
		await expect(page.locator('#syndicates .card', {hasText: 'The Holdfasts'})).toContainText(`Daily standing left: 0 / ${cap}`);
		await expect(page.locator('#syndicates .card', {hasText: 'Cavia'}))
			.toContainText(`Daily standing left: ${(13_500).toLocaleString()} / ${cap}`);
	});

	test.describe('Missions', () => {
		// Level and Mastery Exp are only shown from the xxl breakpoint (1400px) up
		test.use({viewport: {width: 1400, height: 900}});

		test.beforeEach(async ({page}) => {
			await page.click('a[data-tab="missions"]');
			await expect(page.locator('#missions table')).toHaveClass(/table-processed/u);
		});

		test('keeps the header and the Location column in view while the table is scrolled on a narrow screen', async ({page}) => {
			await page.setViewportSize({width: 390, height: 800});
			const wrapper = page.locator('.mission-table-wrapper');
			const scrolledTo = await wrapper.evaluate(element => {
				element.scrollTo({left: 80, top: 500, behavior: 'instant'});
				return {left: element.scrollLeft, top: element.scrollTop};
			});
			expect(Math.abs(scrolledTo.left - 80)).toBeLessThanOrEqual(3);
			expect(Math.abs(scrolledTo.top - 500)).toBeLessThanOrEqual(3);

			const wrapperBox = (await wrapper.boundingBox())!;
			const headerBox = (await page.getByRole('columnheader', {name: 'Location'}).boundingBox())!;
			const cellBox = (await page.locator('#missions tbody tr').nth(15).locator('td').first().boundingBox())!;
			expect(headerBox.y).toBeCloseTo(wrapperBox.y, 0);
			expect(headerBox.x).toBeCloseTo(wrapperBox.x, 0);
			expect(cellBox.x).toBeCloseTo(wrapperBox.x, 0);
		});

		test('sorts by a column, with the largest values first for a number', async ({page}) => {
			const rowCount = await page.locator('#missions tbody tr').count();

			await page.locator('#missions th', {hasText: 'Mastery Exp'}).click();

			const masteryExp = await readMissionColumn(page, 'Mastery Exp');
			expect(masteryExp).toHaveLength(rowCount);
			expect(masteryExp[0]).toBeGreaterThan(0);
			expect(masteryExp).toEqual([...masteryExp].sort((a, b) => b - a));
		});

		test('shows only the missions that pass the filters, which a sort and clearing the filters respect', async ({page}) => {
			const rows = page.locator('#missions tbody tr');
			const total = await rows.count();
			const shownCompletions = async () => readShownMissionCompletions(page);

			await expect(page.getByRole('button', {name: 'Completed', exact: true})).toBeHidden();
			await page.getByRole('button', {name: /^Filters/u}).click();
			await page.getByRole('button', {name: 'Completed', exact: true}).click();

			const completed = await shownCompletions();
			expect(completed.length).toBeGreaterThan(0);
			expect(completed.length).toBeLessThan(total);
			expect(completed.every(completions => completions > 0)).toBe(true);

			await page.locator('#missions th', {hasText: 'Mastery Exp'}).click();
			expect(await shownCompletions()).toHaveLength(completed.length);

			await page.getByRole('button', {name: 'Not Completed', exact: true}).click();

			const notCompleted = await shownCompletions();
			expect(notCompleted.length).toBe(total - completed.length);
			expect(notCompleted.every(completions => completions === 0)).toBe(true);

			await page.getByRole('button', {name: 'Clear filters'}).click();
			await expect(page.getByText(`Showing ${total} of ${total} missions`)).toBeVisible();
		});

		test('finds a region by typing in its dropdown, and picks the first match with Enter', async ({page}) => {
			const total = await page.locator('#missions tbody tr').count();
			const items = await page.locator('.dropdown-item[data-filter="system"]').allTextContents();
			const regions = items.slice(1);
			const query = regions.at(-1)!.toLowerCase();
			const expected = regions.find(region => region.toLowerCase().includes(query))!;
			// Its name is its value, so it is found as the only button in the Region group while the menu is closed
			const toggle = page.getByRole('group', {name: 'Region'}).getByRole('button');

			await page.getByRole('button', {name: /^Filters/u}).click();
			await toggle.click();
			await page.getByRole('searchbox', {name: 'Search region'}).fill(query);
			await page.keyboard.press('Enter');

			await expect(toggle).toHaveText(expected);
			await expect(page.getByText(/^Showing \d+ of \d+ missions$/u)).not.toHaveText(`Showing ${total} of ${total} missions`);
		});

		test('keeps keyboard focus on a dropdown\'s button after an item is picked from its menu', async ({page}) => {
			// Its name is its value, so it is found as the only button in the Region group while the menu is closed
			const toggle = page.getByRole('group', {name: 'Region'}).getByRole('button');
			await page.getByRole('button', {name: /^Filters/u}).click();
			await toggle.focus();
			await page.keyboard.press('Enter');
			await page.keyboard.press('ArrowDown');
			await page.keyboard.press('ArrowDown');
			await page.keyboard.press('Enter');

			await expect(toggle).not.toHaveText('All');
			await expect(toggle).toBeFocused();
		});

		test('totals the completions by each grouping, adding up to the completions in the table', async ({page}) => {
			const completions = await readMissionColumn(page, 'Completions');
			const total = completions.reduce((sum, value) => sum + value, 0);
			expect(total).toBeGreaterThan(0);

			await page.click('a[data-tab="stats"]');
			await page.click('a[data-subtab="missions"]');
			for (const grouping of ['Region', 'Faction', 'Mission Type', 'Tileset']) {
				await page.locator('#mission-aggregate-nav').getByRole('button', {name: grouping, exact: true}).click();
				await expect(page.locator('#mission-aggregate-group')).toHaveText(grouping);

				const groupTotals = await page.locator('#mission-aggregate-rows tr td:nth-child(2)').allTextContents();
				expect(groupTotals.length, grouping).toBeGreaterThan(0);
				expect(groupTotals.reduce((sum, text) => sum + Number(text.replaceAll(',', '')), 0), grouping).toBe(total);
				await expect(page.locator('#mission-aggregate-total td:nth-child(2)')).toHaveText(total.toLocaleString());
			}
		});

		test('sorts by a name from A to Z', async ({page}) => {
			await page.getByRole('columnheader', {name: 'Location'}).click();

			const names = await page.locator('#missions tbody tr td:first-child').allInnerTexts();
			expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, undefined, {numeric: true, ignorePunctuation: true})));
		});

		test('shows what a Dark Sector node gives as tooltips on its icons, even after sorting', async ({page}) => {
			await page.locator('#missions th', {hasText: 'Dark Sector'}).click();

			await page.locator('#missions tbody tr').first().locator('img.dark-sector-icon').first().hover();
			await expect(page.getByRole('tooltip')).toHaveText(/^Resource drop chance \+\d+%$/u);
		});
	});

	test.describe('Aggregate tables', () => {
		const tables = [
			{
				name: 'equipment' as const,
				container: '#equipment-aggregates',
				entries: '#equipment-stats',
				rows: '#equipment-aggregate-rows',
				total: '#equipment-aggregate-total',
				blankColumn: 'Hit %',
				headings: ['#', 'Item', 'Hours', 'Kills', 'Assists', 'Headshots', 'Fired', 'Hit %', 'Affinity'],
				entryHeadings: ['#', 'Item', 'Used', 'Hours', 'Kills', 'Assists', 'Headshots', 'Fired', 'Hit %', 'Affinity'],
			},
			{
				name: 'enemies' as const,
				container: '#enemy-aggregates',
				entries: '#enemy-stats',
				rows: '#enemy-aggregate-rows',
				total: '#enemy-aggregate-total',
				blankColumn: undefined,
				headings: ['#', 'Enemy', 'Kills', 'Assists', 'Headshots', 'Finishers', 'Deaths', 'Scans'],
				entryHeadings: ['#', 'Enemy', 'Kills', 'Assists', 'Headshots', 'Finishers', 'Deaths', 'Scans'],
			},
		];

		for (const table of tables) {
			test.describe(table.name, () => {
				test.beforeEach(async ({page}) => {
					await page.click('a[data-tab="stats"]');
					await showStatsTable(page, table.name, profileData);
				});

				test('has the entry table\'s headings apart from Used, ranks the groups, and totals the shown entries\' kills', async ({page}) => {
					await expect(page.locator(`${table.container} thead th`)).toHaveText(table.headings);
					await expect(page.locator(table.entries).locator('xpath=ancestor::table//thead//th')).toHaveText(table.entryHeadings);

					// Ranks the groups from 1, with the total unranked and last
					const ranks = await page.locator(`${table.rows} tr td:first-child`).allTextContents();
					expect(ranks.length).toBeGreaterThan(2);
					expect(ranks).toEqual(expectedRanks(ranks.length));
					await expect(page.locator(`${table.total} tr`)).toContainText('Total');
					await expect(page.locator(`${table.total} tr td`).first()).toHaveText('');

					// Totals the kills of the entries shown in the table below, which leaves out the unnamed ones by default
					const [aggregateTotal, entriesTotal] = await readKillTotals(page, table.container, table.entries);
					expect(aggregateTotal).toBeGreaterThan(0);
					expect(aggregateTotal).toBe(entriesTotal);
				});

				test('sorts by a column when its heading is clicked, renumbering the ranks, keeping the total at the bottom and sorting blank figures last', async ({page}) => {
					await waitForSortableTable(page, table.rows);
					const heading = page.locator(`${table.container} thead th`, {hasText: 'Kills'});
					await heading.click();
					await heading.click();

					const killsIndex = table.headings.indexOf('Kills');
					const killCells = await page.locator(`${table.rows} tr td:nth-child(${killsIndex + 1})`).allTextContents();
					const kills = toCounts(killCells);
					expect(kills).toEqual(sortedAscending(kills));
					const ranks = await page.locator(`${table.rows} tr td:first-child`).allTextContents();
					expect(ranks).toEqual(expectedRanks(ranks.length));
					await expect(page.locator(`${table.total} tr`)).toContainText('Total');

					// Blank figures sort last when descending
					if (table.blankColumn === undefined) {
						return;
					}

					await page.locator(`${table.container} thead th`, {hasText: table.blankColumn}).click();

					const index = table.headings.indexOf(table.blankColumn);
					const cells = await page.locator(`${table.rows} tr td:nth-child(${index + 1})`).allTextContents();
					const firstBlank = cells.indexOf('—');
					expect(firstBlank, 'some blank cells to check').toBeGreaterThan(0);
					expect(areAllBlank(cells.slice(firstBlank))).toBe(true);
				});
			});
		}
	});
});

test.describe('Profile with nothing in it', () => {
	test('omits the "Marked by" line when nothing has marked the player', async ({page}) => {
		await openProfile(page, emptyProfileData);

		await expect(page.locator('#profile-name')).toContainText('EmptyProfile');
		await expect(page.locator('#marks')).toBeHidden();
	});
});
