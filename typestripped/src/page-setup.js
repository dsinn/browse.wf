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
// Switch the existing favicon from the bundle to avoid editing upstream page templates.
function initFavicon() {
    const favicon = document.head.querySelector('link[rel="icon"]');
    if (!favicon) {
        return;
    }
    const darkIcon = favicon.href;
    const lightIcon = new URL('src/assets/favicon-light.svg', document.baseURI).href;
    const darkModeQuery = window.matchMedia('(prefers-color-scheme: dark)');
    if (!darkModeQuery.matches) {
        favicon.href = lightIcon;
    }
    darkModeQuery.addEventListener('change', ({ matches }) => {
        favicon.href = matches ? darkIcon : lightIcon;
    });
}
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initFavicon, { once: true });
}
else {
    initFavicon();
}
//# sourceMappingURL=page-setup.js.map