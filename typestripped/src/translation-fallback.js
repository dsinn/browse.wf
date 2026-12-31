/**
 Fork-specific fallback translations for names that browse.wf and warframe-public-export-plus
 do not provide.

 Applied to both the public export and Oracle dictionaries in common.js.
 Upstream entries always take precedence over the fallback.
 */
import fallback from './translation-fallback-data.json' with { type: 'json' };
import exportsData from './public-export-fallback-data.json' with { type: 'json' };
const originalDictionaries = new WeakMap();
// Keep dict[entry.name] working for English names without published language keys.
const literalNames = {};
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
export function getItemDataFallback(uniqueName) {
    const name = fallback[uniqueName];
    return typeof name === 'string' ? Promise.resolve({ name }) : undefined;
}
/**
 Returns the given dictionary with fallback entries added for keys it lacks.
 Does not mutate the input.
 */
export function withTranslationFallback(dict) {
    const result = { ...literalNames, ...fallback, ...dict };
    originalDictionaries.set(result, originalDictionaries.get(dict) ?? dict);
    return result;
}
/**
 Looks through each dictionary's original entries before considering injected fallbacks.
 Empty translations and entries that repeat the key are treated as untranslated.
 */
export function resolveTranslation(key, ...dictionaries) {
    for (const dictionary of dictionaries) {
        const translation = (originalDictionaries.get(dictionary) ?? dictionary)[key];
        if (translation && translation !== key) {
            return translation;
        }
    }
    return dictionaries.map(dictionary => dictionary[key]).find(translation => Boolean(translation) && translation !== key);
}
window.getItemDataFallback = getItemDataFallback;
window.withTranslationFallback = withTranslationFallback;
//# sourceMappingURL=translation-fallback.js.map