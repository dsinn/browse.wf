import type {IRegion} from 'warframe-public-export-plus';

// DE's ExportRegions provides the system indexes and the faction index for Perita missions.
export const FORNAX_SYSTEM_INDEX = 25;
const PERITA_SYSTEM_INDEX = 26;
const SUMP_DAZANNAH_FACTION_INDEX = 10;

// Tentative starting hubs, inferred from the first hub in each wiki route name.
// DE's Update 45 notes confirm the hub pairs by mission type. The node ID assignments here follow the wiki.
// https://wiki.warframe.com/w/Module:Missions/data
const fornaxStartingHubs = new Map([
	['TauNode102', 'Lastbloom Lounge'],
	['TauNode103', 'Elder Rustgarden'],
	['TauNode104', 'Lastbloom Lounge'],
	['TauNode105', 'Elder Rustgarden'],
	['TauNode112', 'Lastbloom Lounge'],
	['TauNode113', 'Manifold 90-BF'],
	['TauNode120', 'Manifold 90-BF'],
	['TauNode121', 'Elder Rustgarden'],
	['TauNode122', 'Manifold 90-BF'],
	['TauNode123', 'Elder Rustgarden'],
	['TauNode124', 'Lastbloom Lounge'],
	['TauNode125', 'Manifold 90-BF'],
]);

export function getFornaxHubName(nodeId: string, systemIndex: number, dict: Record<string, string>): string | undefined {
	const hub = systemIndex === FORNAX_SYSTEM_INDEX ? fornaxStartingHubs.get(nodeId) : undefined;
	return hub && (dict[hub] ?? hub);
}

export function getRegionLocation(
	node: Pick<IRegion, 'name' | 'systemIndex' | 'systemName'>,
	nodeId: string,
	dict: Record<string, string>,
): string {
	if (node.systemIndex === FORNAX_SYSTEM_INDEX) {
		return `${dict.Fornax ?? 'Fornax'}, ${dict.Tau ?? 'Tau'}`;
	}

	const name = dict[node.name];
	const system = dict[node.systemName];
	return name && system ? `${name}, ${system}` : nodeId;
}

export type RegionWithFactionIndex = IRegion & {factionIndex?: number};

export function getRegionFactionName(
	node: Pick<RegionWithFactionIndex, 'systemIndex' | 'faction' | 'factionIndex'>,
	factions: Record<string, {name: string}> | undefined,
	dict: Record<string, string>,
): string | undefined {
	const name = node.faction && factions?.[node.faction]?.name;
	const translated = name && dict[name];
	if (translated) {
		return translated;
	}

	// DE's Update 45 notes identify the faction for Perita missions.
	return node.systemIndex === PERITA_SYSTEM_INDEX && node.factionIndex === SUMP_DAZANNAH_FACTION_INDEX
		? dict['Sump Dazannah'] ?? 'Sump Dazannah'
		: undefined;
}
