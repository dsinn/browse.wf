import {
	afterEach,
	expect,
	test,
	vi,
} from 'vitest';
import {exportCache, fetchExport} from './public-export-fetcher';
import {withTranslationFallback} from './translation-fallback';

afterEach(() => {
	exportCache.clear();
});

test('Tau regions resolve through the shared faction, mission and translation lookups', async () => {
	const pvpName = '/Lotus/Language/Missions/MissionName_PVP';
	vi.mocked(fetch)
		.mockResolvedValueOnce(Response.json({}))
		.mockResolvedValueOnce(Response.json({}))
		.mockResolvedValueOnce(Response.json({MT_PVP: {name: pvpName}}));
	const regions = await fetchExport('ExportRegions');
	const factions = await fetchExport('ExportFactions');
	const missions = await fetchExport('ExportMissionTypes');
	const dict = withTranslationFallback({[pvpName]: 'Conclave'});

	for (const node of Object.values<any>(regions)) {
		// Homepage search iterates every region's reward manifests.
		expect(node.rewardManifests).toBeInstanceOf(Array);
		expect(dict[node.name]).toBeTruthy();
		expect(dict[node.systemName]).toBeTruthy();
		if (node.hubName) {
			expect(dict[node.hubName]).toBeTruthy();
			expect(dict[node.name]).toBe('Fornax');
			expect(dict[node.systemName]).toBe('Tau');
		}

		if (node.faction) {
			expect(dict[factions[node.faction].name]).toBeTruthy();
		}

		expect(dict[node.missionName]).toBeTruthy();
		expect(missions[node.missionType].name).toBe(node.missionName);
	}

	const coral = regions.TauNode155;
	expect(dict[coral.name]).toBe('Coral');
	expect(dict[coral.missionName]).toBe('Harvest');
	expect(coral.faction).toBeUndefined();
	expect(dict[regions.PeritaHub.name]).toBe('World-Seeder Oasis');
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
