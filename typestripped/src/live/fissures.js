import { isFilterEnabled } from '../card-filters.js';
import { FACTION_ICON_PATHS } from '../faction-icons.js';
import { fetchExport } from '../public-export-fetcher.js';
import { canonicalizeMissionType } from '../helpers/mission-helpers.js';
import { getRegionFactionName, getRegionLocation } from '../helpers/region-names.js';
import { getTileset, formatTileset } from '../helpers/tileset-helpers.js';
import { addTooltip, disposeTooltips } from '../tooltip.js';
import { scheduleAt } from '../timer-registry.js';
import { fissureMissionFilterKey, getEnabledFissureNotificationKeys } from './fissure-filters.js';
let currentFissures;
let cancelExpiryRefresh;
let playableFissureIds;
let renderRequest = 0;
let requiresRender = false;
const warnedUnknownNodes = new Set();
const ZARIMAN_SYSTEM_INDEX = 21;
const shortFactionNames = new Map([
    ['Fornax Drowners', 'Drowners'],
    ['Sump Dazannah', 'Sump'],
]);
// Keep separate filter preferences for these node variants of Mobile Defense and Defense.
const perNodeMissionFilters = new Map([
    ['TauNode154', 'MT_ENGINEER_DEFENSE'],
    ['TauNode155', 'MT_HARVEST'],
]);
const conflictIcons = {
    overriding: 'ℹ️',
    overridden: '❌',
    waiting: '⏳',
};
const fissureModes = {
    fissures: 'Normal',
    'sp-fissures': 'Steel Path',
    'rj-fissures': 'Railjack',
};
function availabilityDuration(durationMs) {
    const shouldUseMinutes = durationMs >= 60_000;
    const unit = shouldUseMinutes ? 'minute' : 'second';
    const count = Math.max(1, Math.round(durationMs / (shouldUseMinutes ? 60_000 : 1000)));
    return `${shouldUseMinutes ? '~' : ''}${count} ${unit}${count === 1 ? '' : 's'}`;
}
/**
 Marks active Normal and Steel Path fissures before filtering. The latest activation
 wins each node. An older fissure can return only if it outlasts every newer one.
 @see [Void Fissure conflicts](../../docs/fissure-conflicts.md)
 */
function markConflicts(fissures) {
    const byNode = Map.groupBy(fissures, f => f.Node);
    for (const group of byNode.values()) {
        if (group.length < 2) {
            continue;
        }
        // List Normal first for tied activations, without giving it priority.
        group.sort((a, b) => b.activation - a.activation || a.Category.localeCompare(b.Category));
        const [winner, ...others] = group;
        const hasWinner = winner.activation !== others[0].activation;
        for (const fissure of group) {
            // Even an unmarked tie needs an immediate refresh when a contender expires.
            fissure.hasCompetition = true;
            fissure.isBlocked = !hasWinner || fissure !== winner;
        }
        if (!hasWinner) {
            continue;
        }
        const modes = new Set(others.map(f => fissureModes[f.Category]));
        const winnerMode = fissureModes[winner.Category];
        const hasSameMode = modes.has(winnerMode);
        const overriddenModes = (hasSameMode ? 'other ' : '') + [...modes].join(' and ');
        const qualifier = group.length === 2 ? 'other' : 'newest';
        const overridingMode = hasSameMode ? `${qualifier} ${winnerMode}` : winnerMode;
        winner.conflict = {
            status: 'overriding',
            message: `This fissure has overridden the ${overriddenModes} ${others.length === 1 ? 'fissure' : 'fissures'} on this node.`,
        };
        // Only strictly newer activations can delay a fissure's return.
        let blockedUntil = winner.expiry;
        for (const peers of Map.groupBy(others, f => f.activation).values()) {
            const reason = blockedUntil === winner.expiry
                ? `the newer ${winnerMode} fissure expires`
                : 'all newer fissures on this node have expired';
            for (const other of peers) {
                other.conflict = other.expiry > blockedUntil
                    ? { status: 'waiting', message: availabilityMessage(blockedUntil, other.expiry, reason) }
                    : { status: 'overridden', message: `This fissure has been overridden by the ${overridingMode} fissure on this node.` };
            }
            blockedUntil = Math.max(blockedUntil, ...peers.map(f => f.expiry));
        }
    }
}
function availabilityMessage(startMs, endMs, reason) {
    const start = new Date(startMs).toLocaleTimeString();
    const end = new Date(endMs).toLocaleTimeString();
    const duration = availabilityDuration(endMs - startMs);
    return `Available again from ${start} to ${end} (${duration}), after ${reason}.`;
}
function getFissureMissionType(node, fissure) {
    // Railjack filters use the mission name without its localization prefix.
    return fissure.Category === 'rj-fissures'
        ? node?.missionName?.replace('/Lotus/Language/Missions/MissionName_', '') ?? ''
        : node?.missionType ?? fissure.MissionType ?? '';
}
function getFissureMissionFilter(fissure, missionType) {
    return perNodeMissionFilters.get(fissure.Node) ?? canonicalizeMissionType(missionType);
}
function resolveFissureLabel(mission, missionType) {
    return window.toTitleCase(mission || missionType.replace(/^MT_/u, '').replaceAll('_', ' ').toLowerCase() || 'unknown');
}
function buildFissureRow(dict, exports, renderedTierHeadings, fissure) {
    const node = exports.regions[fissure.Node];
    // Node not in the public export yet (e.g. added by a game update); render what the world state gives us
    if (!node && !warnedUnknownNodes.has(fissure.Node)) {
        warnedUnknownNodes.add(fissure.Node);
        console.warn(`Node ${fissure.Node} is missing from ExportRegions; showing fissure untranslated`);
    }
    const tier = fissure.Modifier; // VoidT1 = Lith, VoidT2 = Meso, etc.
    const cardName = fissure.Category; // "fissures", "sp-fissures", or "rj-fissures"
    const missionType = getFissureMissionType(node, fissure);
    const missionFilter = getFissureMissionFilter(fissure, missionType);
    if (!isFilterEnabled(cardName, tier) || !isFilterEnabled(cardName, missionFilter)) {
        return undefined;
    }
    const tr = document.createElement('tr');
    if (localStorage.getItem(fissureMissionFilterKey(cardName, missionFilter)) === '2') {
        tr.classList.add('fw-bold');
    }
    // Tier column
    {
        const th = document.createElement('th');
        if (!renderedTierHeadings[cardName].has(tier)) {
            th.textContent = exports.tiers[tier] ?? tier;
            renderedTierHeadings[cardName].add(tier);
        }
        tr.append(th);
    }
    // Expiry column
    {
        const td = document.createElement('td');
        td.append(window.createExpiryBadge(fissure.expiry, 'Expired'));
        tr.append(td);
    }
    // Mission type + Level range column
    const missionCell = document.createElement('td');
    missionCell.textContent = resolveFissureLabel(node && dict[node.missionName], missionType);
    if (cardName === 'rj-fissures' && Number.isFinite(node?.minEnemyLevel) && Number.isFinite(node?.maxEnemyLevel)) {
        // Normal Void Storms add 10 to the node levels. Steel Path adds another 50.
        const adjustedMin = node.minEnemyLevel + 10;
        const adjustedMax = node.maxEnemyLevel + 10;
        const range = document.createElement('abbr');
        range.textContent = `(${adjustedMin}-${adjustedMax})`;
        range.tabIndex = 0;
        addTooltip(range, `Steel Path: ${adjustedMin + 50}-${adjustedMax + 50}`);
        missionCell.append(' ', range);
    }
    tr.append(missionCell);
    tr.append(buildFactionCell(dict, node, exports.factions));
    tr.append(buildLocationCell(dict, node, fissure.Node));
    if (fissure.conflict) {
        showConflict(tr, missionCell, fissure.conflict);
    }
    return tr;
}
function buildFactionCell(dict, node, factions) {
    const td = document.createElement('td');
    td.classList.add('text-center');
    if (!node || node.systemIndex === ZARIMAN_SYSTEM_INDEX) {
        return td;
    }
    const factionName = getRegionFactionName(node, factions, dict);
    if (!factionName) {
        return td;
    }
    const iconPath = node.faction && FACTION_ICON_PATHS[node.faction];
    const shortName = shortFactionNames.get(factionName);
    if (iconPath) {
        const img = document.createElement('img');
        img.className = 'fissure-faction-icon';
        img.alt = factionName;
        img.width = 16;
        img.height = 16;
        img.tabIndex = 0;
        window.setImageSource(img, iconPath);
        addTooltip(img, factionName);
        td.append(img);
    }
    else if (shortName) {
        const abbr = document.createElement('abbr');
        abbr.textContent = shortName;
        abbr.tabIndex = 0;
        addTooltip(abbr, factionName);
        td.append(abbr);
    }
    else {
        td.textContent = factionName;
    }
    return td;
}
function showConflict(tr, missionCell, { status, message }) {
    // Keep the shared tier heading and conflict icon at full opacity.
    if (status !== 'overriding') {
        const name = document.createElement('span');
        name.classList.add('opacity-50');
        name.textContent = missionCell.textContent;
        missionCell.replaceChildren(name);
        for (const cell of tr.querySelectorAll('td')) {
            if (cell !== missionCell) {
                cell.classList.add('opacity-50');
            }
        }
    }
    const icon = document.createElement('span');
    icon.textContent = conflictIcons[status];
    icon.tabIndex = 0;
    icon.setAttribute('role', 'img');
    icon.setAttribute('aria-label', message);
    addTooltip(icon, message);
    missionCell.prepend(icon, '\u{A0}');
}
function buildLocationCell(dict, node, nodeId) {
    const td = document.createElement('td');
    const locationText = node ? getRegionLocation(node, nodeId, dict) : nodeId;
    const tileset = node && getTileset(node);
    if (tileset) {
        const abbr = document.createElement('abbr');
        abbr.textContent = locationText;
        addTooltip(abbr, formatTileset(tileset));
        td.append(abbr);
    }
    else {
        td.textContent = locationText;
    }
    return td;
}
function observePlayableFissures(fissures) {
    const isFirstSnapshot = playableFissureIds === undefined;
    playableFissureIds ??= new Set();
    const newlyPlayable = [];
    for (const fissure of fissures) {
        if (!fissure.id || fissure.isBlocked || playableFissureIds.has(fissure.id)) {
            continue;
        }
        playableFissureIds.add(fissure.id);
        if (!isFirstSnapshot) {
            newlyPlayable.push(fissure);
        }
    }
    return newlyPlayable;
}
async function notifyNewFissures(fissures, dictPromise) {
    if (fissures.length === 0) {
        return;
    }
    // Read preferences at the availability transition, before waiting for localized names.
    const enabled = getEnabledFissureNotificationKeys();
    const candidates = fissures.filter(fissure => isFilterEnabled(fissure.Category, fissure.Modifier));
    if (enabled.size === 0 || candidates.length === 0) {
        return;
    }
    const [dict, regions] = await Promise.all([dictPromise, fetchExport('ExportRegions')]);
    const { fissureTiers } = globalThis;
    for (const fissure of candidates) {
        const card = fissure.Category;
        const node = regions[fissure.Node];
        const missionType = getFissureMissionType(node, fissure);
        const missionFilter = getFissureMissionFilter(fissure, missionType);
        if (!enabled.has(fissureMissionFilterKey(card, missionFilter))
            || Date.now() >= fissure.expiry || !currentFissures?.some(f => f.id === fissure.id && !f.isBlocked)) {
            continue;
        }
        const kind = card === 'rj-fissures' ? 'Void Storm' : 'fissure';
        const tier = fissureTiers[fissure.Modifier] ?? fissure.Modifier;
        const mission = resolveFissureLabel(node && dict[node.missionName], missionType);
        const location = node ? getRegionLocation(node, fissure.Node, dict) : fissure.Node;
        window.sendNotification?.(`${tier} ${mission} ${kind} available at ${location} (${fissureModes[card]}).`);
    }
}
export async function updateFissures(shouldForceRender = false) {
    const worldState = window.worldState;
    if (!Array.isArray(worldState?.ActiveMissions)) {
        return;
    }
    const now = Date.now();
    const { ActiveMissions, VoidStorms = [] } = worldState;
    const fissures = [];
    function addActive(mission, category) {
        const activation = Number(mission.Activation.$date.$numberLong);
        const expiry = Number(mission.Expiry.$date.$numberLong);
        if (activation <= now && now < expiry) {
            fissures.push({
                Category: category,
                id: mission._id?.$oid,
                activation,
                expiry,
                Node: mission.Node,
                MissionType: mission.MissionType,
                Modifier: category === 'rj-fissures' ? mission.ActiveMissionTier : mission.Modifier,
            });
        }
    }
    for (const mission of ActiveMissions) {
        addActive(mission, mission.Hard ? 'sp-fissures' : 'fissures');
    }
    // Resolve conflicts before applying card filters.
    markConflicts(fissures);
    // Each Railjack Void Storm is shared by Normal and Steel Path.
    for (const storm of VoidStorms) {
        addActive(storm, 'rj-fissures');
    }
    const newlyPlayable = observePlayableFissures(fissures);
    // Ordinary expiries alone shouldn't trigger a rebuild during the cleanup grace period.
    // Keep expired conflicts in the comparison so their markers clear immediately.
    const previous = currentFissures?.filter(f => f.hasCompetition || f.expiry > now);
    const shouldUpdate = shouldForceRender || JSON.stringify(fissures) !== JSON.stringify(previous);
    if (shouldUpdate) {
        currentFissures = fissures;
        // Clear conflict markers at expiry without waiting for the usual cleanup grace period.
        cancelExpiryRefresh?.();
        const nextRefresh = Math.min(...fissures.map(f => f.hasCompetition ? f.expiry : f.expiry + 60_000));
        cancelExpiryRefresh = Number.isFinite(nextRefresh)
            ? scheduleAt(nextRefresh, async () => updateFissures(true))
            : undefined;
    }
    const shouldRender = shouldUpdate || requiresRender;
    if (!shouldRender && newlyPlayable.length === 0) {
        return;
    }
    const dictPromise = window.getDictPromise();
    await Promise.all([
        notifyNewFissures(newlyPlayable, dictPromise),
        shouldRender ? renderFissures(dictPromise) : undefined,
    ]);
}
async function renderFissures(dictPromise) {
    if (!currentFissures) {
        return;
    }
    requiresRender = true;
    const request = ++renderRequest;
    const [dict, ExportRegions, ExportFactions, exportImages] = await Promise.all([
        dictPromise ?? window.getDictPromise(),
        fetchExport('ExportRegions'),
        fetchExport('ExportFactions'),
        fetchExport('ExportImages'),
    ]);
    if (request !== renderRequest) {
        return;
    }
    window.ExportImages = exportImages;
    // Sort by tier first, then by expiry within each tier
    const sortedFissures = currentFissures.toSorted((a, b) => {
        const tierDiff = (a.Modifier.codePointAt(5) ?? 0) - (b.Modifier.codePointAt(5) ?? 0);
        return tierDiff === 0 ? a.expiry - b.expiry : tierDiff;
    });
    const tbody = {
        fissures: document.createElement('tbody'),
        'sp-fissures': document.createElement('tbody'),
        'rj-fissures': document.createElement('tbody'),
    };
    // Track which tier headings have been rendered for each category
    const renderedTierHeadings = {
        fissures: new Set(),
        'sp-fissures': new Set(),
        'rj-fissures': new Set(),
    };
    const { fissureTiers } = globalThis;
    for (const fissure of sortedFissures) {
        const row = buildFissureRow(dict, { regions: ExportRegions, factions: ExportFactions, tiers: fissureTiers }, renderedTierHeadings, fissure);
        if (row) {
            tbody[fissure.Category].append(row);
        }
    }
    // Show empty state message if no missions rendered for a category
    for (const category of Object.keys(tbody)) {
        if (renderedTierHeadings[category].size > 0) {
            continue;
        }
        const tr = document.createElement('tr');
        const td = document.createElement('td');
        td.textContent = 'No missions to display based on the current filters.';
        tr.append(td);
        tbody[category].append(tr);
    }
    for (const [category, body] of Object.entries(tbody)) {
        const table = document.querySelector(`#${category}-table`);
        disposeTooltips(table);
        table.replaceChildren(body);
    }
    requiresRender = false;
}
window.updateFissures = updateFissures;
window.renderFissures = renderFissures;
//# sourceMappingURL=fissures.js.map