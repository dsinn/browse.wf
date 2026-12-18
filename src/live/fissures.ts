import {isFilterEnabled} from '../card-filters.js';
import {fetchExport} from '../public-export-fetcher.js';
import {canonicalizeMissionType} from '../helpers/mission-helpers.js';
import {getTileset, formatTileset} from '../helpers/tileset-helpers.js';
import {addTooltip, disposeTooltips} from '../tooltip.js';
import {scheduleAt} from '../timer-registry.js';

let renderedFissures: Fissure[] | undefined;
let cancelExpiryRefresh: (() => void) | undefined;
const warnedUnknownNodes = new Set<string>();

const conflictIcons = {overriding: 'ℹ️', overridden: '❌', waiting: '⏳'};
type FissureConflict = {status: keyof typeof conflictIcons; message: string};

type Fissure = {
	Category: 'fissures' | 'sp-fissures' | 'rj-fissures';
	activation: number;
	expiry: number;
	Node: string;
	MissionType?: string;
	Modifier: string;
	hasCompetition?: boolean;
	conflict?: FissureConflict;
};

function availabilityDuration(durationMs: number): string {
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
function markConflicts(fissures: Fissure[]): void {
	const byNode = Map.groupBy(fissures, f => f.Node);
	for (const group of byNode.values()) {
		if (group.length < 2) {
			continue;
		}

		// Even an unmarked tie needs an immediate refresh when a contender expires.
		for (const fissure of group) {
			fissure.hasCompetition = true;
		}

		// List Normal first for tied activations, without giving it priority.
		group.sort((a, b) => b.activation - a.activation || a.Category.localeCompare(b.Category));
		const [winner, ...others] = group;
		if (winner.activation === others[0].activation) {
			continue;
		}

		const mode = (f: Fissure) => f.Category === 'sp-fissures' ? 'Steel Path' : 'Normal';
		const modes = new Set(others.map(f => mode(f)));
		const winnerMode = mode(winner);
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
					? {status: 'waiting', message: availabilityMessage(blockedUntil, other.expiry, reason)}
					: {status: 'overridden', message: `This fissure has been overridden by the ${overridingMode} fissure on this node.`};
			}

			blockedUntil = Math.max(blockedUntil, ...peers.map(f => f.expiry));
		}
	}
}

function availabilityMessage(startMs: number, endMs: number, reason: string): string {
	const start = new Date(startMs);
	const end = new Date(endMs);
	const duration = availabilityDuration(endMs - startMs);
	const endLabel = start.toDateString() === end.toDateString()
		? end.toLocaleTimeString()
		: end.toLocaleString();
	return `Available again from ${start.toLocaleTimeString()} to ${endLabel} (${duration}), after ${reason}.`;
}

function resolveFissureLabels(dict: Record<string, string>, factions: any, node: any, nodeId: string): {
	location: string;
	mission?: string;
	faction?: string;
	tileset?: string;
} {
	if (!node) {
		return {location: nodeId};
	}

	const name = dict[node.name];
	const system = dict[node.systemName];
	const mission = dict[node.missionName];
	const faction = node.faction && factions[node.faction];
	return {
		mission: mission ? window.toTitleCase(mission) : undefined,
		faction: faction && node.systemIndex !== 21 ? dict[faction.name] : undefined,
		location: name && system ? `${name}, ${system}` : nodeId,
		tileset: getTileset(node),
	};
}

function getFissureMissionType(node: any, fissure: Fissure): string {
	// Railjack filters use the mission name without its localization prefix.
	return fissure.Category === 'rj-fissures'
		? node?.missionName?.replace('/Lotus/Language/Missions/MissionName_', '') ?? ''
		: node?.missionType ?? fissure.MissionType ?? '';
}

function buildFissureRow(
	dict: Record<string, string>,
	exports: {regions: any; factions: any; tiers: any},
	renderedTierHeadings: Record<string, Set<string>>,
	fissure: Fissure,
): HTMLTableRowElement | undefined {
	const node = exports.regions[fissure.Node];
	// Node not in the public export yet (e.g. added by a game update); render what the world state gives us
	if (!node && !warnedUnknownNodes.has(fissure.Node)) {
		warnedUnknownNodes.add(fissure.Node);
		console.warn(`Node ${fissure.Node} is missing from ExportRegions; showing fissure untranslated`);
	}

	const tier = fissure.Modifier; // VoidT1 = Lith, VoidT2 = Meso, etc.
	const cardName = fissure.Category; // "fissures", "sp-fissures", or "rj-fissures"
	const missionType = getFissureMissionType(node, fissure);

	if (!isFilterEnabled(cardName, tier) || !isFilterEnabled(cardName, canonicalizeMissionType(missionType))) {
		return undefined;
	}

	const labels = resolveFissureLabels(dict, exports.factions, node, fissure.Node);
	const tr = document.createElement('tr');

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
	missionCell.textContent = labels.mission ?? window.toTitleCase(missionType.replace(/^MT_/u, '').replaceAll('_', ' ').toLowerCase() || 'unknown');
	if (cardName === 'rj-fissures' && Number.isFinite(node?.minEnemyLevel) && Number.isFinite(node?.maxEnemyLevel)) {
		// Normal Void Storms add 10 to the node levels. Steel Path adds another 50.
		const adjustedMin = (node.minEnemyLevel as number) + 10;
		const adjustedMax = (node.maxEnemyLevel as number) + 10;
		const range = document.createElement('abbr');
		range.textContent = `(${adjustedMin}-${adjustedMax})`;
		range.tabIndex = 0;
		addTooltip(range, `Steel Path: ${adjustedMin + 50}-${adjustedMax + 50}`);
		missionCell.append(' ', range);
	}

	tr.append(missionCell);

	// Faction column (only show when systemIndex != 21)
	{
		const td = document.createElement('td');
		td.textContent = labels.faction ?? '';

		tr.append(td);
	}

	tr.append(buildLocationCell(labels.location, labels.tileset));

	if (fissure.conflict) {
		showConflict(tr, missionCell, fissure.conflict);
	}

	return tr;
}

function showConflict(tr: HTMLTableRowElement, missionCell: HTMLTableCellElement, {status, message}: FissureConflict) {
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

function buildLocationCell(locationText: string, tileset?: string): HTMLTableCellElement {
	const td = document.createElement('td');
	if (tileset) {
		const abbr = document.createElement('abbr');
		abbr.textContent = locationText;
		addTooltip(abbr, formatTileset(tileset));
		td.append(abbr);
	} else {
		td.textContent = locationText;
	}

	return td;
}

export async function updateFissures(shouldForceRender = false) {
	const [dict, ExportRegions, ExportFactions] = await Promise.all([
		window.getDictPromise(),
		fetchExport('ExportRegions'),
		fetchExport('ExportFactions'),
	]);

	const now = Date.now();
	const {ActiveMissions, VoidStorms} = (window as any).worldState;
	const fissures: Fissure[] = [];
	function addActive(mission: any, category: Fissure['Category']) {
		const activation = Number(mission.Activation.$date.$numberLong);
		const expiry = Number(mission.Expiry.$date.$numberLong);
		if (activation <= now && now < expiry) {
			fissures.push({
				Category: category,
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

	// Ordinary expiries alone shouldn't trigger a rebuild during the cleanup grace period.
	// Keep expired conflicts in the comparison so their markers clear immediately.
	if (!shouldForceRender && renderedFissures) {
		const previous = renderedFissures.filter(f => f.hasCompetition || f.expiry > now);
		if (JSON.stringify(fissures) === JSON.stringify(previous)) {
			return;
		}
	}

	renderedFissures = [...fissures];
	// Clear conflict markers at expiry without waiting for the usual cleanup grace period.
	cancelExpiryRefresh?.();
	const nextRefresh = Math.min(...fissures.map(f => f.hasCompetition ? f.expiry : f.expiry + 60_000));
	cancelExpiryRefresh = Number.isFinite(nextRefresh)
		? scheduleAt(nextRefresh, async () => updateFissures(true))
		: undefined;

	// Sort by tier first, then by expiry within each tier
	fissures.sort((a, b) => {
		const tierDiff = (a.Modifier.codePointAt(5) ?? 0) - (b.Modifier.codePointAt(5) ?? 0);
		return tierDiff === 0 ? a.expiry - b.expiry : tierDiff;
	});

	const tbody = {
		fissures: document.createElement('tbody'),
		'sp-fissures': document.createElement('tbody'),
		'rj-fissures': document.createElement('tbody'),
	};
	// Track which tier headings have been rendered for each category
	const renderedTierHeadings: Record<string, Set<string>> = {
		fissures: new Set<string>(),
		'sp-fissures': new Set<string>(),
		'rj-fissures': new Set<string>(),
	};

	const {fissureTiers} = (globalThis as any);

	for (const fissure of fissures) {
		const row = buildFissureRow(dict, {regions: ExportRegions, factions: ExportFactions, tiers: fissureTiers}, renderedTierHeadings, fissure);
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
		tbody[category as keyof typeof tbody].append(tr);
	}

	for (const [category, body] of Object.entries(tbody)) {
		const table = document.querySelector(`#${category}-table`)!;
		disposeTooltips(table);
		table.replaceChildren(body);
	}
}

window.updateFissures = updateFissures;
