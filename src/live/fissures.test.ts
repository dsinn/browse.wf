import {
	describe,
	test,
	expect,
	beforeEach,
	afterEach,
	vi,
} from 'vitest';
import {loadMock, setupMockFetch} from '@test/helpers/api-mocks';
import {loadCommonJsFunctions, mockBootstrapTooltip} from '@test/helpers/dom-helpers';
import {loadFixture} from '@test/helpers/fixture-loader';
import {testCardFilters} from '@test/live/card-filters-factory';
import {resetTimerRegistry} from '../timer-registry';
import {exportCache, fetchExport} from '../public-export-fetcher';
import {withTranslationFallback} from '../translation-fallback';
import {initializeFissureMissionFilters} from './fissure-filters';
import {updateFissures} from './fissures';

// Test generic card filter integration for Fissures card
// This verifies: gear icon, accordion, checkboxes, localStorage persistence, auto-expand
testCardFilters('fissures');

describe('Fissure notification controls', () => {
	afterEach(() => {
		vi.useRealTimers();
		vi.unstubAllGlobals();
		localStorage.clear();
	});

	test('requests browser permission when enabling a bell', () => {
		vi.useFakeTimers();
		const requestPermission = vi.fn(async () => 'denied');
		vi.stubGlobal('Notification', {permission: 'default', requestPermission});
		initializeFissureMissionFilters(vi.fn<() => void>());

		const bell = document.querySelector<HTMLButtonElement>('#notify-fissures-MT_DEFENSE')!;
		expect(bell.title).toBe('Enable notifications');
		bell.click();
		expect(requestPermission).toHaveBeenCalledOnce();
		expect(bell.title).toBe('Disable notifications');
	});
});

describe('Void Fissures Card', () => {
	test('renders fissure data from worldState', () => {
		const worldState = loadMock('worldState.json');

		expect(worldState.ActiveMissions).toBeDefined();
		expect(Array.isArray(worldState.ActiveMissions)).toBe(true);
		expect(worldState.ActiveMissions.length).toBeGreaterThan(0);

		expect(worldState.VoidStorms).toBeDefined();
		expect(Array.isArray(worldState.VoidStorms)).toBe(true);
		expect(worldState.VoidStorms.length).toBeGreaterThan(0);
	});

	test('fissures within each tier are sorted by expiry in chronological order', () => {
		const worldState = loadMock('worldState.json');

		// Combine ActiveMissions and VoidStorms into fissures array, mimicking live.ts logic
		const fissures = Array.from(worldState.ActiveMissions, (fissure: any) => ({
			Category: fissure.Hard ? 'sp-fissures' : 'fissures',
			Hard: fissure.Hard,
			Activation: fissure.Activation,
			Expiry: fissure.Expiry,
			Node: fissure.Node,
			Modifier: fissure.Modifier,
		}));

		for (const fissure of worldState.VoidStorms) {
			fissures.push({
				Category: 'rj-fissures',
				Hard: false,
				Activation: fissure.Activation,
				Expiry: fissure.Expiry,
				Node: fissure.Node,
				Modifier: fissure.ActiveMissionTier,
			});
		}

		// Sort by tier first, then by expiry within each tier (same logic as live.ts)
		fissures.sort((a, b) => {
			const tierDiff = (a.Modifier.codePointAt(5) ?? 0) - (b.Modifier.codePointAt(5) ?? 0);
			return tierDiff === 0 ? Number(a.Expiry.$date.$numberLong) - Number(b.Expiry.$date.$numberLong) : tierDiff;
		});

		// Group by tier and Hard mode to verify chronological ordering
		const tierGroups = Object.groupBy(fissures, fissure => `${fissure.Hard ? 'SP-' : ''}${String(fissure.Modifier)}`);

		// Verify each tier group is sorted chronologically by expiry
		for (const group of Object.values(tierGroups)) {
			if (group === undefined || group.length <= 1) {
				continue; // Single-item groups are trivially sorted
			}

			const expiries = group.map(f => Number(f.Expiry.$date.$numberLong));

			// Check that each expiry is <= the next one (chronological order)
			for (let i = 0; i < expiries.length - 1; i++) {
				expect(expiries[i]).toBeLessThanOrEqual(expiries[i + 1]);
			}

			// Additional verification: compare with a sorted copy
			const sortedExpiries = [...expiries].sort((a: number, b: number) => a - b);
			expect(expiries).toEqual(sortedExpiries);
		}
	});

	test('identifies missions with unsorted expiries in mock data', () => {
		const worldState = loadMock('worldState.json');

		// Group missions by tier WITHOUT sorting to see original order
		const byTierAndMode: Record<string, string[]> = {};

		for (const m of worldState.ActiveMissions as any[]) {
			const key = `${m.Hard ? 'SP-' : ''}${String(m.Modifier)}`;
			byTierAndMode[key] ||= [];
			byTierAndMode[key].push(m.Expiry.$date.$numberLong);
		}

		for (const m of worldState.VoidStorms as any[]) {
			const key = `RJ-${String(m.ActiveMissionTier)}`;
			byTierAndMode[key] ||= [];
			byTierAndMode[key].push(m.Expiry.$date.$numberLong);
		}

		// Find at least one tier with unsorted missions
		let hasUnsorted = false;
		for (const [tier, expiries] of Object.entries(byTierAndMode)) {
			if (expiries.length <= 1) {
				continue;
			}

			const sorted = [...expiries].sort((a: string, b: string) => Number(a) - Number(b));
			const isAlreadySorted = JSON.stringify(expiries) === JSON.stringify(sorted);

			if (isAlreadySorted) {
				continue;
			}

			hasUnsorted = true;
			// Verify specific tiers we know are unsorted from our analysis
			if (['SP-VoidT2', 'SP-VoidT3', 'VoidT4', 'VoidT5'].includes(tier)) {
				expect(isAlreadySorted).toBe(false);
			}
		}

		// Ensure the mock data actually has unsorted missions to test the sorting logic
		expect(hasUnsorted).toBe(true);
	});

	test('has correct tier labels', () => {
		const worldState = loadMock('worldState.json');

		const fissureTiers = {
			VoidT1: 'Lith',
			VoidT2: 'Meso',
			VoidT3: 'Neo',
			VoidT4: 'Axi',
			VoidT5: 'Requiem',
			VoidT6: 'Omnia',
		};

		// Check that all modifiers in mock data have corresponding tier labels
		const allModifiers = new Set([
			...worldState.ActiveMissions.map((m: any) => m.Modifier),
			...worldState.VoidStorms.map((m: any) => m.ActiveMissionTier),
		]);

		for (const modifier of allModifiers) {
			expect(fissureTiers).toHaveProperty(modifier);
		}
	});

	test('separates normal, steel path, and void storms correctly', () => {
		const worldState = loadMock('worldState.json');

		const normalFissures = worldState.ActiveMissions.filter((m: any) => !m.Hard);
		const steelPathFissures = worldState.ActiveMissions.filter((m: any) => m.Hard);
		const voidStorms = worldState.VoidStorms;

		expect(normalFissures.length).toBeGreaterThan(0);
		expect(steelPathFissures.length).toBeGreaterThan(0);
		expect(voidStorms.length).toBeGreaterThan(0);

		// Verify they're mutually exclusive
		expect(normalFissures.every((m: any) => !m.Hard)).toBe(true);
		expect(steelPathFissures.every((m: any) => m.Hard)).toBe(true);
	});
});

describe('Void Fissures - updateFissures', () => {
	beforeEach(() => {
		setupMockFetch();
		mockBootstrapTooltip();
		localStorage.clear();

		vi.stubGlobal('fissureTiers', {
			VoidT1: 'Lith', VoidT2: 'Meso', VoidT3: 'Neo', VoidT4: 'Axi', VoidT5: 'Requiem', VoidT6: 'Omnia',
		});
		vi.stubGlobal('toTitleCase', (s: string) => s.replaceAll(/\b\w/gu, c => c.toUpperCase()));
		vi.stubGlobal('createExpiryBadge', () => document.createElement('span'));
		vi.stubGlobal('setImageSource', vi.fn());
		vi.stubGlobal('ExportImages', undefined);

		vi.useFakeTimers();
	});

	afterEach(() => {
		resetTimerRegistry();
		vi.useRealTimers();
		localStorage.clear();
		vi.unstubAllGlobals();
	});

	describe('rendering', () => {
		beforeEach(() => {
			vi.stubGlobal('worldState', loadMock('worldState.json'));
			// Freeze time to within the mock worldState's fissure active window (Jan 11 2026 06:30 UTC)
			vi.setSystemTime(1_768_131_600_000);
		});

		test('waits for image metadata on a cold load before rendering faction icons', async () => {
			const iconPath = '/Lotus/Interface/Icons/Player/FactionGrineer.png';
			const images = Promise.withResolvers<Record<string, {contentHash: string}>>();
			exportCache.set('ExportImages', images.promise);
			loadCommonJsFunctions(['setImageSource']);

			const rendering = updateFissures(true).catch((error: unknown) => error);
			await vi.advanceTimersByTimeAsync(0);
			const table = document.querySelector('#fissures-table')!;
			expect(table.textContent).toContain('Loading...');

			images.resolve({[iconPath]: {contentHash: 'mock-hash'}});
			await expect(rendering).resolves.toBeUndefined();
			const icon = table.querySelector<HTMLImageElement>('img[alt="Grineer"]');
			expect(icon?.src).toBe(`https://content.warframe.com/PublicExport${iconPath}!mock-hash`);
		});

		test('renders fissure rows with tier labels into fissures-table', async () => {
			await updateFissures(true);
			const tbody = document.querySelector('#fissures-table tbody');
			expect(tbody).toBeTruthy();
			const headings = [...tbody!.querySelectorAll('th')].map(th => th.textContent).filter(Boolean);
			expect(headings.length).toBeGreaterThan(0);
			// All headings should be known tier labels
			const knownTiers = new Set(['Lith', 'Meso', 'Neo', 'Axi', 'Requiem', 'Omnia']);
			for (const h of headings) {
				expect(knownTiers.has(h), `Unknown tier label: ${h}`).toBe(true);
			}
		});

		test('each row has mission name and location cells', async () => {
			await updateFissures(true);
			const tbody = document.querySelector('#fissures-table tbody');
			const rows = [...tbody!.querySelectorAll('tr')];
			// Skip the empty-state row if present
			const dataRows = rows.filter(tr => !tr.querySelector('td[colspan]') && tr.querySelectorAll('td').length >= 3);
			expect(dataRows.length).toBeGreaterThan(0);
			for (const row of dataRows) {
				const cells = row.querySelectorAll('td');
				// Mission name cell (index 1) should have text
				expect(cells[1]?.textContent?.trim(), 'mission name').toBeTruthy();
				// Location cell (index 3) should contain a comma
				expect(cells[3]?.textContent, 'location').toMatch(/,/u);
			}
		});

		test('tier heading appears once per tier in a category', async () => {
			await updateFissures(true);
			const tbody = document.querySelector('#fissures-table tbody');
			const headings = [...tbody!.querySelectorAll('th')].map(th => th.textContent).filter(Boolean);
			// Each heading should be unique (tier rendered only on first row of that tier)
			expect(new Set(headings).size).toBe(headings.length);
		});

		test('unchecking a tier filter removes that tier heading and its rows', async () => {
			// Disable Lith (VoidT1)
			localStorage.setItem('live.filter.fissures.VoidT1', '0');
			await updateFissures(true);

			const tbody = document.querySelector('#fissures-table tbody');
			const headings = [...tbody!.querySelectorAll('th')].map(th => th.textContent).filter(Boolean);
			expect(headings).not.toContain('Lith');
		});

		test('unchecking a tier still shows other tier headings', async () => {
			localStorage.setItem('live.filter.fissures.VoidT1', '0');
			await updateFissures(true);

			const tbody = document.querySelector('#fissures-table tbody');
			const headings = [...tbody!.querySelectorAll('th')].map(th => th.textContent).filter(Boolean);
			// Other tiers present in mock data should still appear
			expect(headings.some(h => h !== 'Lith')).toBe(true);
		});

		test('when all tiers are unchecked, shows empty-state message', async () => {
			for (const tier of ['VoidT1', 'VoidT2', 'VoidT3', 'VoidT4', 'VoidT5', 'VoidT6']) {
				localStorage.setItem(`live.filter.fissures.${tier}`, '0');
			}

			await updateFissures(true);

			const tbody = document.querySelector('#fissures-table tbody');
			expect(tbody!.textContent).toContain('No missions to display based on the current filters.');
			const headings = [...tbody!.querySelectorAll('th')].filter(th => th.textContent);
			expect(headings.length).toBe(0);
		});

		test('location cell has tileset tooltip on abbr element', async () => {
			await updateFissures(true);
			const tbody = document.querySelector('#fissures-table tbody');
			const rows = tbody!.querySelectorAll('tr');
			expect(rows.length).toBeGreaterThan(0);

			const locationCell = rows[0].querySelectorAll('td')[3];
			const abbr = locationCell?.querySelector('abbr');
			expect(abbr, 'location should be wrapped in <abbr> with tileset tooltip').toBeTruthy();
			const title = abbr!.dataset.bsTitle;
			expect(title, 'tileset tooltip should be non-empty').toBeTruthy();
		});
	});

	describe('Tau fissures', () => {
		beforeEach(() => {
			const now = 1_768_131_600_000;
			vi.setSystemTime(now);
			const mission = {
				Activation: {$date: {$numberLong: String(now - 1000)}},
				Expiry: {$date: {$numberLong: String(now + 7000)}},
				Modifier: 'VoidT6',
			};
			vi.stubGlobal('worldState', {
				ActiveMissions: [
					{...mission, Node: 'TauNode122', MissionType: 'MT_INTEL'},
					{
						...mission, Node: 'TauNode156', MissionType: 'MT_CONVOY_DEFENSE', Hard: true,
					},
				],
				VoidStorms: [],
			});
			// Exercise the shared fallback pipeline with no published regions or factions.
			vi.mocked(fetch).mockResolvedValueOnce(Response.json({})).mockResolvedValueOnce(Response.json({}));
			vi.stubGlobal('getDictPromise', async () => withTranslationFallback({}));
		});

		afterEach(() => {
			exportCache.clear();
		});

		test('shows mission, faction, location and tileset without missing-node warnings', async () => {
			const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
			await updateFissures(true);

			const normal = document.querySelectorAll('#fissures-table td');
			expect([...normal].slice(1).map(cell => cell.textContent)).toEqual(['Spy', 'Drowners', 'Fornax, Tau']);
			expect(normal[3].querySelector('abbr')?.dataset.bsTitle).toBe('Fornax');
			const steel = document.querySelectorAll('#sp-fissures-table td');
			expect([...steel].slice(1).map(cell => cell.textContent)).toEqual(['Convoy', 'Sump', 'Basalt, Perita']);
			expect(steel[3].querySelector('abbr')?.dataset.bsTitle).toBe('Perita');
			expect(warn).not.toHaveBeenCalled();
			warn.mockRestore();
		});

		test('keeps existing Spy and Convoy preferences', async () => {
			localStorage.setItem('live.filter.fissures.MT_SPY', '0');
			localStorage.setItem('live.filter.sp-fissures.MT_CONVOY_DEFENSE', '0');
			await updateFissures(true);
			expect(document.querySelector('#fissures-table')!.textContent).toContain('No missions to display');
			expect(document.querySelector('#sp-fissures-table')!.textContent).toContain('No missions to display');
		});

		test.each(['fissures', 'sp-fissures'])('Survival controls both variants on %s', async card => {
			document.body.innerHTML = loadFixture('live');
			const missions = (window as any).worldState.ActiveMissions;
			const mission = {...missions[0], Hard: card === 'sp-fissures', MissionType: 'MT_SURVIVAL'};
			missions.splice(0, missions.length, {...mission, Node: 'TauNode124'}, {...mission, Node: 'TauNode152'});
			localStorage.setItem(`live.filter.${card}.MT_SANDSTORM_SURVIVAL`, '0');
			initializeFissureMissionFilters(vi.fn<() => void>());
			await updateFissures(true);

			const panel = document.querySelector(`#${card}-filters`)!;
			expect(panel.querySelector('[data-filter-type="MT_SANDSTORM_SURVIVAL"]')).toBeNull();
			const table = document.querySelector(`#${card}-table`)!;
			const names = [...table.querySelectorAll('td:nth-child(3)')].map(cell => cell.textContent);
			expect(names).toEqual(['Survival', 'Sandstorm Survival']);

			const button = panel.querySelector<HTMLButtonElement>('button[data-filter-type="MT_SURVIVAL"]')!;
			button.click();
			await updateFissures(true);
			expect(table.textContent).toContain('No missions to display');
		});

		test.each([
			['TauNode154', 'Engineer Defense'],
			['TauNode155', 'Harvest'],
			['TauNode156', 'Convoy'],
		])('filters %s by its own %s button on each card', async (nodeId, label) => {
			document.body.innerHTML = loadFixture('live');
			const missions = (window as any).worldState.ActiveMissions;
			for (const mission of missions) {
				mission.Node = nodeId;
				mission.MissionType = 'MT_DEFENSE';
			}

			const cards = ['fissures', 'sp-fissures'];
			for (const card of cards) {
				localStorage.setItem(`live.filter.${card}.MT_DEFENSE`, '0');
			}

			initializeFissureMissionFilters(vi.fn<() => void>());

			await updateFissures(true);
			for (const card of cards) {
				const table = document.querySelector(`#${card}-table`)!;
				expect(table.textContent).toContain(label);
				const buttons = document.querySelectorAll<HTMLButtonElement>(`#${card}-filters button`);
				const button = [...buttons].find(element => element.getAttribute('aria-label') === `Display ${label}`)!;
				button.click();
				await updateFissures(true);
				expect(table.textContent).toContain('No missions to display');
			}
		});

		test.each(['Translated Faction', ''])('uses published translations for a faction without an icon (%s)', async factionName => {
			const regions = await fetchExport('ExportRegions');
			regions.TauNode122 = {
				missionName: 'mission', name: 'node', systemName: 'planet', systemIndex: 1, faction: 'unpublished',
			};
			const factions = await fetchExport('ExportFactions');
			factions.unpublished = {name: 'faction'};
			vi.stubGlobal('getDictPromise', async () => ({
				mission: 'Translated Spy', node: 'Hub', planet: 'Planet', faction: factionName,
			}));
			await updateFissures(true);
			const cells = document.querySelectorAll<HTMLTableCellElement>('#fissures-table td');
			expect([...cells].slice(1).map(cell => cell.textContent)).toEqual(['Translated Spy', factionName, 'Hub, Planet']);
			expect(cells[2].childElementCount).toBe(0);
			expect(Object.hasOwn(cells[2].dataset, 'bsToggle')).toBe(false);
		});
	});

	describe('node missing from ExportRegions', () => {
		const NOW = 1_768_131_600_000;

		beforeEach(() => {
			vi.setSystemTime(NOW);
			vi.stubGlobal('worldState', {
				ActiveMissions: [{
					Activation: {$date: {$numberLong: String(NOW - 1000)}},
					Expiry: {$date: {$numberLong: String(NOW + 7000)}},
					Node: 'TauNode999',
					MissionType: 'MT_CONVOY_DEFENSE',
					Modifier: 'VoidT1',
				}],
				VoidStorms: [],
			});
		});

		test('renders an untranslated row with the raw node and world state mission type', async () => {
			const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
			await updateFissures(true);
			await updateFissures(true);

			const cells = document.querySelectorAll('#fissures-table tbody tr td');
			expect(cells[1].textContent).toBe('Convoy Defense');
			expect(cells[2].textContent).toBe('');
			expect(cells[3].textContent).toBe('TauNode999');
			expect(warn).toHaveBeenCalledTimes(1);
			warn.mockRestore();
		});

		test('the mission type filter still applies', async () => {
			localStorage.setItem('live.filter.fissures.MT_CONVOY_DEFENSE', '0');
			await updateFissures(true);

			expect(document.querySelector('#fissures-table tbody')!.textContent)
				.toContain('No missions to display');
		});
	});

	describe('same-node conflicts', () => {
		const now = 1_768_131_600_000;
		const mission = (isHard: boolean, activation: number, expiry = 90_000) => ({
			Node: 'SolNode20',
			Hard: isHard,
			Modifier: 'VoidT2',
			Activation: {$date: {$numberLong: String(now + activation)}},
			Expiry: {$date: {$numberLong: String(now + expiry)}},
		});
		const icon = (card: string) => document.querySelector<HTMLElement>(`#${card}-table [role="img"]`);
		const withoutTimestamps = (title?: string) => title?.replace(
			/from [^(]+ to [^(]+ \(/u,
			'from <start> to <end> (',
		);

		beforeEach(() => {
			vi.setSystemTime(now);
		});

		test.each([true, false])('the later activation wins even when its tier is filtered out (Steel Path wins = %s)', async hard => {
			const winner = hard ? 'sp-fissures' : 'fissures';
			const older = hard ? 'fissures' : 'sp-fissures';
			vi.stubGlobal('worldState', {
				ActiveMissions: [mission(hard, -1000, 5000), mission(!hard, -2000)],
				VoidStorms: [],
			});
			await updateFissures(true);
			expect(icon(winner)?.dataset.bsTitle).toBe(
				`This fissure has overridden the ${hard ? 'Normal' : 'Steel Path'} fissure on this node.`,
			);
			expect(withoutTimestamps(icon(older)?.dataset.bsTitle)).toBe(
				`Available again from <start> to <end> (~1 minute), after the newer ${hard ? 'Steel Path' : 'Normal'} fissure expires.`,
			);

			localStorage.setItem(`live.filter.${winner}.VoidT2`, '0');
			await updateFissures(true);
			expect(icon(winner)).toBeNull();
			expect(icon(older)).toBeTruthy();

			await vi.advanceTimersByTimeAsync(6000);
			expect(icon(older)).toBeNull();
			expect(document.querySelector(`#${older}-table abbr`)).toBeTruthy();
		});

		test.each([
			[false, 'Normal', 'fissures'],
			[true, 'Steel Path', 'sp-fissures'],
		] as const)('distinguishes two fissures in the same mode (Steel Path = %s)', async (isHard, mode, card) => {
			vi.stubGlobal('worldState', {
				ActiveMissions: [mission(isHard, -2000), mission(isHard, -1000)],
				VoidStorms: [],
			});
			await updateFissures(true);
			const icons = document.querySelectorAll<HTMLElement>(`#${card}-table [role="img"]`);
			expect(icons[0].dataset.bsTitle).toBe(`This fissure has been overridden by the other ${mode} fissure on this node.`);
			expect(icons[1].dataset.bsTitle).toBe(`This fissure has overridden the other ${mode} fissure on this node.`);
		});

		test.each([
			[1000, '1 second'],
			[59_000, '59 seconds'],
			[60_000, '~1 minute'],
			[110_000, '~2 minutes'],
		] as const)('shows the approximate duration of a %i ms availability window', async (duration, expected) => {
			vi.stubGlobal('worldState', {
				ActiveMissions: [mission(false, -2000, 5000 + duration), mission(true, -1000, 5000)],
				VoidStorms: [],
			});
			await updateFissures(true);
			expect(withoutTimestamps(icon('fissures')?.dataset.bsTitle)).toBe(
				`Available again from <start> to <end> (${expected}), after the newer Steel Path fissure expires.`,
			);
		});

		test('waits for all newer fissures and only promises a return if there is time left', async () => {
			vi.stubGlobal('worldState', {
				ActiveMissions: [
					mission(false, -4000, 30_000),
					mission(true, -3000, 10_000),
					mission(true, -2000, 20_000),
					mission(false, -1000, 5000),
				],
				VoidStorms: [],
			});
			await updateFissures(true);
			const normal = document.querySelectorAll<HTMLElement>('#fissures-table [role="img"]');
			expect(withoutTimestamps(normal[1].dataset.bsTitle)).toBe(
				'Available again from <start> to <end> (10 seconds), after all newer fissures on this node have expired.',
			);
			expect(icon('sp-fissures')?.dataset.bsTitle).toBe('This fissure has been overridden by the newest Normal fissure on this node.');

			await vi.advanceTimersByTimeAsync(6000);
			expect(withoutTimestamps(icon('fissures')?.dataset.bsTitle)).toBe(
				'Available again from <start> to <end> (10 seconds), after the newer Steel Path fissure expires.',
			);
			await vi.advanceTimersByTimeAsync(15_000);
			expect(icon('fissures')).toBeNull();
			expect(document.querySelector('#fissures-table abbr')).toBeTruthy();
		});

		test('identifies the newest fissure when three share a mode', async () => {
			vi.stubGlobal('worldState', {
				ActiveMissions: [mission(false, -3000), mission(false, -2000), mission(false, -1000)],
				VoidStorms: [],
			});
			await updateFissures(true);
			const icons = document.querySelectorAll<HTMLElement>('#fissures-table [role="img"]');
			expect(icons[0].dataset.bsTitle).toBe('This fissure has been overridden by the newest Normal fissure on this node.');
			expect(icons[2].dataset.bsTitle).toBe('This fissure has overridden the other Normal fissures on this node.');
		});

		test.each([true, false])('tied older fissures share a return time regardless of input order (Steel Path first = %s)', async isSteelFirst => {
			const normal = mission(false, -2000, 30_000);
			const steel = mission(true, -2000, 40_000);
			const tied = isSteelFirst ? [steel, normal] : [normal, steel];
			vi.stubGlobal('worldState', {
				ActiveMissions: [mission(false, -1000, 20_000), ...tied, mission(true, -3000, 50_000)],
				VoidStorms: [],
			});
			await updateFissures(true);

			const titles = (card: string) => [...document.querySelectorAll<HTMLElement>(`#${card}-table [role="img"]`)]
				.map(element => withoutTimestamps(element.dataset.bsTitle));
			expect(titles('fissures')).toEqual([
				'This fissure has overridden the other Normal and Steel Path fissures on this node.',
				'Available again from <start> to <end> (10 seconds), after the newer Normal fissure expires.',
			]);
			expect(titles('sp-fissures')).toEqual([
				'Available again from <start> to <end> (20 seconds), after the newer Normal fissure expires.',
				'Available again from <start> to <end> (10 seconds), after all newer fissures on this node have expired.',
			]);
		});

		test('rechecks a tied lead at expiry without waiting for a poll or the cleanup grace period', async () => {
			vi.stubGlobal('worldState', {
				ActiveMissions: [mission(false, -1000, 5000), mission(true, -1000, 20_000), mission(false, -2000, 30_000)],
				VoidStorms: [],
			});
			await updateFissures(true);
			expect(icon('fissures')).toBeNull();
			expect(icon('sp-fissures')).toBeNull();

			await vi.advanceTimersByTimeAsync(5000);
			expect(icon('sp-fissures')?.dataset.bsTitle).toBe('This fissure has overridden the Normal fissure on this node.');
			expect(withoutTimestamps(icon('fissures')?.dataset.bsTitle)).toBe(
				'Available again from <start> to <end> (10 seconds), after the newer Steel Path fissure expires.',
			);
		});

		test('ignores ties, inactive missions and Void Storms, and detects a change below the latest activation', async () => {
			const active = [mission(true, -2000), mission(false, -2000), mission(false, 5000), mission(true, -3000, -1)];
			vi.stubGlobal('worldState', {
				ActiveMissions: active,
				VoidStorms: [{...mission(false, -500), ActiveMissionTier: 'VoidT2'}],
			});
			await updateFissures(true);
			expect(icon('fissures')).toBeNull();
			expect(icon('sp-fissures')).toBeNull();
			expect(icon('rj-fissures')).toBeNull();

			active[0] = mission(true, -1000);
			await updateFissures();
			expect(icon('fissures')?.dataset.bsTitle).toBe('This fissure has been overridden by the Steel Path fissure on this node.');
			expect(icon('rj-fissures')).toBeNull();
		});
	});

	test('keeps ordinary expiries through a poll and removes each after its 60-second grace period', async () => {
		const worldState = loadMock('worldState-fissures-expiry.json');
		vi.stubGlobal('worldState', worldState);
		vi.setSystemTime(worldState.Time * 1000);
		const table = document.querySelector('#fissures-table')!;

		// Telesto expires at +5s and Ose at +100s.
		await updateFissures(true);
		expect(table.textContent).toContain('Telesto');
		expect(table.textContent).toContain('Ose');

		await vi.advanceTimersByTimeAsync(64_000);
		worldState.ActiveMissions.shift();
		await updateFissures();
		expect(table.textContent).toContain('Telesto');

		await vi.advanceTimersByTimeAsync(1000);
		expect(table.textContent).not.toContain('Telesto');
		expect(table.textContent).toContain('Ose');

		await vi.advanceTimersByTimeAsync(95_000);
		expect(table.textContent).toContain('No missions to display');
	});
});
