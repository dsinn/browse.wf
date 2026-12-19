/**
 Fork-specific fallback translations for names that browse.wf and warframe-public-export-plus
 do not provide.

 Applied to both the public export and Oracle dictionaries in common.js.
 Upstream entries always take precedence over the fallback.
 */
import fallback from './translation-fallback-data.json' with {type: 'json'};
import exportsData from './public-export-fallback-data.json' with {type: 'json'};

// Keep dict[entry.name] working for English names without published language keys.
const literalNames: Record<string, string> = {};
for (const name of [
	...Object.values(exportsData.ExportFactions).map(faction => faction.name),
	...Object.values(exportsData.ExportMissionTypes).map(mission => mission.name),
	...Object.values(exportsData.ExportSyndicates).flatMap(syndicate => [syndicate.name, ...syndicate.titles.map(title => title.name)]),
	...Object.values(exportsData.ExportRegions).flatMap(node => [
		node.name,
		node.systemName,
		'regionName' in node && node.regionName,
		'hubName' in node && node.hubName,
		'factionName' in node && node.factionName,
	]),
]) {
	if (name && !name.startsWith('/')) {
		literalNames[name] = name;
	}
}

/**
 Stand-in item data (just a name) for an item we have a fallback name for.
 Returns undefined for anything else, so the caller falls through to the normal request.
 */
export function getItemDataFallback(uniqueName: string): Promise<{name: string}> | undefined {
	const name = (fallback as Record<string, unknown>)[uniqueName];
	return typeof name === 'string' ? Promise.resolve({name}) : undefined;
}

/**
 Returns the given dictionary with fallback entries added for keys it lacks.
 Does not mutate the input.
 */
export function withTranslationFallback(dict: Record<string, string>): Record<string, string> {
	return {...literalNames, ...fallback, ...dict};
}

(window as any).getItemDataFallback = getItemDataFallback;
(window as any).withTranslationFallback = withTranslationFallback;
