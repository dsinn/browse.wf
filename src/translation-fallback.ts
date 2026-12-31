/**
 Fork-specific fallback translations for names that browse.wf and warframe-public-export-plus
 do not provide.

 Applied to both the public export and Oracle dictionaries in common.js.
 Upstream entries always take precedence over the fallback.
 */
import fallback from './translation-fallback-data.json' with {type: 'json'};
import exportsData from './public-export-fallback-data.json' with {type: 'json'};

const originalDictionaries = new WeakMap<Record<string, string>, Record<string, string>>();

// Keep dict[entry.name] working for English names without published language keys.
const literalNames: Record<string, string> = {};
for (const name of [
	...Object.values(exportsData.ExportFactions).map(faction => faction.name),
	...Object.values(exportsData.ExportMissionTypes).map(mission => mission.name),
	...Object.values(exportsData.ExportSyndicates).flatMap(syndicate => [syndicate.name, ...syndicate.titles.map(title => title.name)]),
	...Object.values(exportsData.ExportRegions).flatMap(node => [
		node.name,
		node.systemName,
		'missionName' in node && node.missionName,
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
	const result = {...literalNames, ...fallback, ...dict};
	originalDictionaries.set(result, originalDictionaries.get(dict) ?? dict);
	return result;
}

/**
 Looks through each dictionary's original entries before considering injected fallbacks.
 Empty translations and entries that repeat the key are treated as untranslated.
 */
export function resolveTranslation(key: string, ...dictionaries: Array<Record<string, string>>): string | undefined {
	for (const dictionary of dictionaries) {
		const translation = (originalDictionaries.get(dictionary) ?? dictionary)[key];
		if (translation && translation !== key) {
			return translation;
		}
	}

	return dictionaries.map(dictionary => dictionary[key]).find(translation => Boolean(translation) && translation !== key);
}

(window as any).getItemDataFallback = getItemDataFallback;
(window as any).withTranslationFallback = withTranslationFallback;
