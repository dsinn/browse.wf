import {
	afterEach,
	expect,
	test,
	vi,
} from 'vitest';
import {getRegionFactionName} from './helpers/region-names';
import {exportCache, fetchExport} from './public-export-fetcher';
import {withTranslationFallback} from './translation-fallback';

afterEach(() => {
	exportCache.clear();
});

test('Tau regions resolve through the shared faction, mission and translation lookups', async () => {
	vi.mocked(fetch)
		.mockResolvedValueOnce(Response.json({}))
		.mockResolvedValueOnce(Response.json({}));
	const regions = await fetchExport('ExportRegions');
	const factions = await fetchExport('ExportFactions');
	const dict = withTranslationFallback({});

	for (const node of Object.values<any>(regions)) {
		// Homepage search iterates every region's reward manifests.
		expect(node.rewardManifests).toBeInstanceOf(Array);
		expect(dict[node.name]).toBeTruthy();
		expect(dict[node.systemName]).toBeTruthy();
		if (node.nodeType !== 0) {
			continue;
		}

		expect(dict[node.missionName]).toBeTruthy();
		expect(getRegionFactionName(node, factions, dict)).toBeTruthy();
	}

	const cascade = regions.TauNode104;
	expect(cascade).toMatchObject({
		name: 'VOID CASCADE', systemName: 'Fornax', systemIndex: 25, minEnemyLevel: 70, maxEnemyLevel: 75,
	});
	expect(getRegionFactionName(cascade, factions, dict)).toBe('Fornax Drowners');
	expect(regions.TauNode122.missionType).toBe('MT_INTEL');
	expect(regions.TauNode120.missionIndex).toBe(47);
	expect(regions.TauNode112.missionIndex).toBe(49);

	const coral = regions.TauNode155;
	expect(coral).toMatchObject({
		name: 'Coral', systemName: 'Perita', systemIndex: 26, missionType: 'MT_DEFENSE', factionIndex: 10,
	});
	expect(dict[coral.missionName]).toBe('Harvest');
	expect(getRegionFactionName(coral, factions, dict)).toBe('Sump Dazannah');
	expect(dict[regions.PeritaHub.name]).toBe('World-Seeder Oasis');
	expect(regions.PeritaHub.missionType).toBeUndefined();
});

test('published regions and factions take precedence over Tau fallbacks', async () => {
	const region = {name: 'PublishedNode'};
	const faction = {name: 'PublishedFaction'};
	vi.mocked(fetch).mockResolvedValueOnce(Response.json({TauNode124: region}));
	vi.mocked(fetch).mockResolvedValueOnce(Response.json({FC_TAU_SENTIENT: faction}));
	const regions = await fetchExport('ExportRegions');
	const factions = await fetchExport('ExportFactions');
	expect(regions.TauNode124).toEqual(region);
	expect(factions.FC_TAU_SENTIENT).toEqual(faction);
});
