import { normalizeStoreItemPath } from '../helpers/path-helpers.js';
import { enableInternalNameTooltips, renderInternalName } from '../profile/internal-name.js';
import { fetchExport } from '../public-export-fetcher.js';
import { addTooltip, disposeTooltips } from '../tooltip.js';
const live = window;
function currentManifest() {
    return live.worldState?.PrimeVaultTraders?.[0]?.PrimeLegendsManifest;
}
function renderOffering(cell, name) {
    if (name.startsWith('/')) {
        renderInternalName(cell, name);
    }
    else {
        cell.textContent = name;
    }
}
function initTable(body, items) {
    const search = body.querySelector('#prime-legends-search');
    const clear = body.querySelector('#prime-legends-clear');
    const reset = body.querySelector('#prime-legends-reset');
    const noResults = body.querySelector('#prime-legends-no-results');
    const table = body.querySelector('table');
    const scroller = table.parentElement;
    let offers = [];
    function filter() {
        const query = search.value.toLocaleLowerCase();
        clear.classList.toggle('invisible', !query);
        // Keep hidden rows in table-sort-js's sort so clearing the filter preserves the order.
        for (const row of items.rows) {
            row.hidden = !row.cells[0].textContent.toLocaleLowerCase().includes(query);
        }
        const hasMatches = Boolean(items.querySelector('tr:not([hidden])'));
        noResults.hidden = hasMatches;
        scroller.hidden = !hasMatches;
        scroller.scrollTop = 0;
    }
    enableInternalNameTooltips(items);
    addTooltip(body.querySelector('#prime-legends-reset-tooltip'), 'Reset sorting by column');
    search.addEventListener('input', filter);
    clear.addEventListener('click', () => {
        search.value = '';
        filter();
        search.focus();
    });
    table.tHead.addEventListener('click', () => {
        if (!table.classList.contains('table-processed')) {
            return;
        }
        reset.disabled = false;
        scroller.scrollTop = 0;
    });
    function resetSort() {
        renderOffers(items, offers);
        reset.disabled = true;
        filter();
    }
    reset.addEventListener('click', resetSort);
    return (nextOffers) => {
        if (offers.length === nextOffers.length && nextOffers.every(({ name, cost }, index) => name === offers[index].name && cost === offers[index].cost)) {
            return;
        }
        offers = nextOffers;
        resetSort();
    };
}
function renderOffers(items, offers) {
    const rows = document.createDocumentFragment();
    for (const { name, cost } of offers) {
        const row = document.createElement('tr');
        renderOffering(row.insertCell(), name);
        const price = row.insertCell();
        price.className = 'text-center';
        price.textContent = String(cost);
        rows.append(row);
    }
    disposeTooltips(items);
    items.replaceChildren(rows);
}
async function loadRegalAyaIcon(icon) {
    const [icons, images] = await Promise.all([
        fetchExport('ExportTextIcons'),
        fetchExport('ExportImages'),
    ]);
    const path = icons.PRIME_TOKEN?.DIT_AUTO;
    if (!path) {
        return;
    }
    window.ExportImages = images;
    window.setImageSource(icon, path);
}
export function initPrimeLegends(dictPromise) {
    const loading = document.querySelector('#prime-legends-loading');
    const empty = document.querySelector('#prime-legends-empty');
    const body = document.querySelector('#prime-legends-body');
    const items = document.querySelector('#prime-legends-items');
    const refreshTable = initTable(body, items);
    const icon = body.querySelector('#regal-aya-icon');
    addTooltip(icon, 'Regal Aya cost');
    const discounts = body.querySelector('#prime-legends-discounts');
    addTooltip(discounts, 'Prices shown do not reflect promotional discounts.');
    discounts.addEventListener('click', event => {
        event.stopPropagation();
    });
    void loadRegalAyaIcon(icon).catch(() => {
        // The Cost label and tooltip still work if the icon exports are unavailable.
    });
    return async () => {
        const manifest = currentManifest();
        if (!manifest?.length) {
            refreshTable([]);
            loading.classList.add('d-none');
            empty.classList.remove('d-none');
            body.classList.add('d-none');
            return;
        }
        const [dict, bundles, resources, customs] = await Promise.all([
            live.dict ?? dictPromise,
            fetchExport('ExportBundles'),
            fetchExport('ExportResources'),
            fetchExport('ExportCustoms'),
        ]);
        if (manifest !== currentManifest()) {
            return;
        }
        const offers = manifest.map(({ ItemType: itemType = '', PrimePrice: cost }) => {
            const path = normalizeStoreItemPath(itemType);
            const item = bundles[path] ?? resources[path] ?? customs[path];
            return { name: dict[item?.name] || item?.name || itemType, cost };
        });
        refreshTable(offers);
        loading.classList.add('d-none');
        empty.classList.add('d-none');
        body.classList.remove('d-none');
    };
}
window.initPrimeLegends = initPrimeLegends;
//# sourceMappingURL=prime-legends.js.map