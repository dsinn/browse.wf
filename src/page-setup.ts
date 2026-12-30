/**
Keep old bookmarks and restored history entries on the canonical page URL.
*/
export function normalizePageUrl() {
	const url = new URL(globalThis.location.href);
	const cleanPath = url.pathname.replace(/\.html$/iu, '');
	if (cleanPath === url.pathname) {
		return;
	}

	url.pathname = cleanPath;
	history.replaceState(history.state, '', url.href);
}

normalizePageUrl();
globalThis.addEventListener('popstate', normalizePageUrl);
globalThis.addEventListener('pageshow', normalizePageUrl);
