/**
 Augments the upstream equipment stats table with rank column, category
 filter bar, Used% column, Fired and Hit% columns, and Archwing icon handling.
 Items without an entry in the export data are shown by internal name under
 the "Unnamed" category.

 Called via (window as any).augmentEquipmentStats() immediately after the
 upstream rendering block in profile.ts populates #equipment-stats.
 */
import { logger } from '../logger.js';
import { fetchExport } from '../public-export-fetcher.js';
import { addTooltip } from '../tooltip.js';
import { renderEquipmentAggregates } from './aggregate-stats.js';
import { enableInternalNameTooltips, renderInternalName } from './internal-name.js';
import { NO_VALUE_SORT, NO_VALUE_TEXT } from './no-value.js';
import { appendUnnamedToggle, clearStatsFilterBar, EQUIPMENT_CATEGORIES, initStatsFilterBar, makeRenumber, UNNAMED_CATEGORY, } from './stats-filters.js';
// Shared, since toLocaleString with options builds a new formatter on every call, for each of the many rows
const HOURS_FORMAT = new Intl.NumberFormat(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
// Cells in the Used, Fired and Hit% columns that have no value show a placeholder that sorts last
function createNoValueCell() {
    const cell = document.createElement('td');
    cell.textContent = NO_VALUE_TEXT;
    cell.className = 'text-body-secondary';
    cell.dataset.sort = String(NO_VALUE_SORT);
    return cell;
}
function setCellValue(cell, text, sortValue) {
    cell.textContent = text;
    cell.classList.remove('text-body-secondary');
    cell.dataset.sort = String(sortValue);
}
const ARCHWING_PREFIX = '<ARCHWING> ';
const ARCHWING_ICON = '/Lotus/Interface/Icons/StoreIcons/Gear/GenericArchwingSystems.png';
// Sentinels, Kubrow/Kavat companions, and MOA companions all occupy the same
// equipment slot in-game, so they share one Used% denominator even though
// they remain separate categories for filtering/display purposes.
const SHARED_DENOMINATOR_KEY = 'Sentinels+Companions';
const SHARED_DENOMINATOR_CATEGORIES = new Set(['Sentinels', 'KubrowPets', 'MoaPets']);
function denominatorKeyFor(category) {
    return SHARED_DENOMINATOR_CATEGORIES.has(category) ? SHARED_DENOMINATOR_KEY : category;
}
let equipmentRankObserver;
function computeCategoryTotals(weapons, exportWarframes, exportWeapons, exportSentinels) {
    const totals = {};
    for (const item of weapons) {
        const type = exportWarframes[item.type] ?? exportWeapons[item.type] ?? exportSentinels[item.type];
        if (!type) {
            continue;
        }
        const category = type.productCategory ?? 'SpecialItems';
        if (category === 'SpecialItems') {
            continue;
        }
        const key = denominatorKeyFor(category);
        totals[key] = (totals[key] ?? 0) + (Number(item.equipTime) || 0);
    }
    return totals;
}
function augmentArchwingName(nameCell) {
    const name = nameCell.getHTML();
    if (!name.startsWith(ARCHWING_PREFIX)) {
        return;
    }
    nameCell.replaceChildren();
    const wrap = document.createElement('div');
    wrap.className = 'item-name-wrap';
    const img = document.createElement('img');
    img.className = 'item-name-icon';
    window.setImageSource(img, ARCHWING_ICON);
    const iconWrap = document.createElement('span');
    iconWrap.className = 'item-name-icon-wrap';
    addTooltip(iconWrap, 'Archwing');
    iconWrap.append(img);
    wrap.append(iconWrap);
    wrap.append(document.createTextNode(name.slice(ARCHWING_PREFIX.length)));
    nameCell.append(wrap);
}
/**
 Augments one equipment row in place: adds the rank, Used%, Fired and Hit% cells and formats the name and hours.

 @param tr - The row of the item in the equipment table.
 @param item - The item's entry in the profile's weapon stats.
 @param type - The item's export entry, or undefined for an unnamed item.
 @param total - The equip time of the item's category, the denominator of Used%.
 */
function augmentEquipmentRow(tr, item, type, total) {
    // Capture cell references before mutating the row
    const nameCell = tr.cells[0];
    const hoursCell = tr.cells[1];
    const affinityCell = tr.cells[5];
    // Prepend rank cell
    const rankCell = document.createElement('td');
    tr.insertBefore(rankCell, tr.firstChild);
    if (type) {
        augmentArchwingName(nameCell);
    }
    else {
        renderInternalName(nameCell, item.type);
    }
    // Insert Used% cell before hours cell, then reformat hours
    const equipTime = item.equipTime ?? 0;
    const usedCell = createNoValueCell();
    if (type) {
        const usedPercent = total ? equipTime / total * 100 : 0;
        setCellValue(usedCell, `${usedPercent.toFixed(2)}%`, usedPercent);
    }
    hoursCell.before(usedCell);
    // Insert Fired and Hit% cells before the affinity cell. Hit% is blank unless both counters were recorded,
    // since a weapon with shots fired but no hits key usually just doesn't track hits.
    const fired = Number(item.fired) || 0;
    const firedCell = createNoValueCell();
    const hitRateCell = createNoValueCell();
    if (fired > 0) {
        setCellValue(firedCell, fired.toLocaleString(), fired);
    }
    if (fired > 0 && typeof item.hits === 'number') {
        const hitPercent = item.hits / fired * 100;
        setCellValue(hitRateCell, `${hitPercent.toFixed(1)}%`, hitPercent);
        hitRateCell.title = `${item.hits.toLocaleString()} hits / ${fired.toLocaleString()} fired`;
    }
    affinityCell.before(firedCell, hitRateCell);
    // Reformat hours cell (now index 3) to locale string
    hoursCell.textContent = HOURS_FORMAT.format(equipTime / 3600);
}
/**
 Empties what the fork adds around the Equipment table (its totals, filter bar and unnamed toggle), for when its rows
 are replaced, so that none of it describes the previous rows until augmentEquipmentStats rebuilds it.
 */
export function clearEquipmentStats() {
    equipmentRankObserver?.disconnect();
    equipmentRankObserver = undefined;
    renderEquipmentAggregates([], []);
    document.querySelector('#equipment-unnamed-toggle')?.replaceChildren();
    const filterBar = document.querySelector('#equipment-filter-bar');
    if (filterBar) {
        clearStatsFilterBar(filterBar);
    }
}
export async function augmentEquipmentStats(profile) {
    clearEquipmentStats();
    const unnamedToggle = document.querySelector('#equipment-unnamed-toggle');
    const equipmentFilterBar = document.querySelector('#equipment-filter-bar');
    const equipmentTbody = document.querySelector('#equipment-stats');
    const rows = equipmentTbody.querySelectorAll('tr');
    if (rows.length === 0) {
        logger.warn('augmentEquipmentStats: #equipment-stats is empty');
        return;
    }
    const [ExportWarframes, ExportWeapons, ExportSentinels] = await Promise.all([
        fetchExport('ExportWarframes'),
        fetchExport('ExportWeapons'),
        fetchExport('ExportSentinels'),
    ]);
    const weapons = (profile?.Stats?.Weapons ?? []);
    if (rows.length !== weapons.length) {
        // E.g. a cached profile.js that still skips items without an export entry; the rows can't be matched up
        logger.warn(`augmentEquipmentStats: ${rows.length} rows for ${weapons.length} items`);
        return;
    }
    const categoryTotals = computeCategoryTotals(weapons, ExportWarframes, ExportWeapons, ExportSentinels);
    const presentCategories = new Set();
    const categories = [];
    for (const [rowIndex, item] of weapons.entries()) {
        const type = ExportWarframes[item.type] ?? ExportWeapons[item.type] ?? ExportSentinels[item.type];
        const tr = rows[rowIndex];
        const category = type ? (type.productCategory ?? 'SpecialItems') : UNNAMED_CATEGORY;
        tr.dataset.category = category;
        presentCategories.add(category);
        categories.push(category);
        augmentEquipmentRow(tr, item, type, categoryTotals[denominatorKeyFor(category)] ?? 0);
    }
    const equipmentEntries = Object.entries(EQUIPMENT_CATEGORIES).map(([key, { tooltip, icon, displayText }]) => ({
        key, tooltip, icon, displayText,
    }));
    const { renumber, observer } = makeRenumber(equipmentTbody, equipmentRankObserver);
    equipmentRankObserver = observer;
    renderEquipmentAggregates(weapons, categories, false);
    initStatsFilterBar(equipmentFilterBar, equipmentTbody, equipmentEntries, renumber);
    if (presentCategories.has(UNNAMED_CATEGORY)) {
        appendUnnamedToggle(unnamedToggle, equipmentTbody, 'Show unnamed items', () => {
            renumber();
            renderEquipmentAggregates(weapons, categories, equipmentTbody.dataset.showUnnamed === 'true');
        });
        enableInternalNameTooltips(equipmentTbody);
    }
    renumber();
}
window.augmentEquipmentStats = augmentEquipmentStats;
//# sourceMappingURL=equipment-stats.js.map