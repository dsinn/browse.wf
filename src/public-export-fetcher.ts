/**
 Lazy singleton fetcher for warframe-public-export-plus JSON files.
 Each export is fetched at most once per page load; subsequent calls
 return the cached promise.

 Context-aware:
 - Browser: fetches via HTTP (warframe-public-export-plus/<name>.json)
 - Node.js: imports directly from the warframe-public-export-plus package
 */

import fallback from './public-export-fallback-data.json' with {type: 'json'};

export const exportCache = new Map<string, Promise<any>>();

// Oracle still returns a bounty removed in warframe-public-export-plus f3cf3e13.
// Tau nodes use player-facing mission types (e.g. Harvest arrives as MT_DEFENSE).
// Perita nodes provide a faction name while the game's faction ID is unknown.
function applyFallbacks(name: string, data: Record<string, unknown>) {
	// Preserve upstream entries and avoid mutating the imported Node.js package.
	return Object.hasOwn(fallback, name) ? {...fallback[name as keyof typeof fallback], ...data} : data;
}

async function fetchExportBrowser(name: string): Promise<any> {
	return fetch(`warframe-public-export-plus/${name}.json`).then(async r => r.json());
}

async function fetchExportNode(name: string): Promise<any> {
	const pkg = await import('warframe-public-export-plus');
	return (pkg as any)[name];
}

const isBrowser = typeof document !== 'undefined';
const fetchExportImpl = isBrowser ? fetchExportBrowser : fetchExportNode;

export async function fetchExport(name: string): Promise<any> {
	let promise = exportCache.get(name);
	if (promise === undefined) {
		promise = fetchExportImpl(name).then(data => applyFallbacks(name, data));
		exportCache.set(name, promise);
	}

	return promise;
}

if (isBrowser) {
	window.fetchExport = fetchExport;
}
