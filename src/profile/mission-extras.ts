/**
 Extras for the Missions tab rows. Upstream renders each row as location | completions | steel path | note, and this
 adds everything else, such that every column can be sorted.
 It also shows teletype for tags without a known node (such as the old raid keys).

 Each row is tagged with data attributes (completions, steel path, system, etc.)
 for mission-aggregates.ts to total and mission-filters.ts to filter by.

 Called via (window as any).augmentMissionRow() for each row rendered by profile.ts.
 */

import type {IRegion} from 'warframe-public-export-plus';
import {lastPathSegment} from '../helpers/path-helpers.js';
import {
	FORNAX_SYSTEM_INDEX,
	getFornaxHubName,
	getRegionFactionName,
	type RegionWithFactionIndex,
} from '../helpers/region-names.js';
import {formatTileset, getTileset} from '../helpers/tileset-helpers.js';
import {createTooltip} from '../tooltip.js';
import {renderInternalName, enableInternalNameTooltips} from './internal-name.js';
import {NO_VALUE_SORT} from './no-value.js';
import {EQUIPMENT_CATEGORIES} from './stats-filters.js';

// Sorts text below every real one when ascending (the usual first click), like NO_VALUE_SORT does for numbers
const NO_VALUE_TEXT_SORT = '￿';
// What a screen reader reads for an empty-looking cell, in place of the dash the other tables show
const HIDDEN_NO_VALUE_TEXT = 'None';

const PVP_MISSION_TYPE = 'MT_PVP';
// Systems that the location text left the system name out for, or the faction
const SANCTUARY_SYSTEM_INDEX = 19;
const ZARIMAN_SYSTEM_INDEX = 21;

const BOOSTER_ICON_FOLDER = '/Lotus/Interface/Icons/StoreIcons/Boosters';

type BonusTier = {maxPercent: number; resourceIcon: string; affinityIcon: string};

// The booster icons of a bonus get better with its size: the first tier whose maximum covers it. Both bonuses share
// the same tiers, so that a percentage looks the same for either, and the ranges split their percentages across the
// nodes about evenly. There are three because the resource drop chance booster (the blue one; the orange one is for
// resource amount) has no Legendary icon.
const BONUS_TIERS: BonusTier[] = [
	{
		maxPercent: 15,
		resourceIcon: `${BOOSTER_ICON_FOLDER}/ResourceBoosterBlueBronze.png`,
		affinityIcon: `${BOOSTER_ICON_FOLDER}/AffinityBoosterBronze.png`,
	},
	{
		maxPercent: 23,
		resourceIcon: `${BOOSTER_ICON_FOLDER}/ResourceBoosterBlueSilver.png`,
		affinityIcon: `${BOOSTER_ICON_FOLDER}/AffinityBoosterSilver.png`,
	},
	{
		maxPercent: Infinity,
		resourceIcon: `${BOOSTER_ICON_FOLDER}/ResourceBoosterBlueGold.png`,
		affinityIcon: `${BOOSTER_ICON_FOLDER}/AffinityBoosterGold.png`,
	},
];
const WEAPON_BONUS: Record<string, {label: string; icon: string}> = {
	Melee: {label: 'Melee', icon: EQUIPMENT_CATEGORIES.Melee.icon},
	Rifles: {label: 'Rifle', icon: EQUIPMENT_CATEGORIES.LongGuns.icon},
	Pistols: {label: 'Pistol', icon: EQUIPMENT_CATEGORIES.Pistols.icon},
	Shotguns: {label: 'Shotgun', icon: '/Lotus/Interface/Icons/StoreIcons/Weapons/PrimaryWeapons/Weapons/Strun.png'},
};
const DARK_SECTOR_ICON_CLASS = 'dark-sector-icon';
// The abbreviation that stands in for a header too wide for a narrow screen, with the full header as its tooltip
const SHORT_HEADER_CLASS = 'mission-short-header';
// Lets profile.css cap the width of the note, which is long but on few rows
const NOTE_CELL_CLASS = 'mission-note';

let highScoreCache: {source: unknown; scores: Map<string, number>} | undefined;

function getHighScores(): Map<string, number> {
	const missions = window.profile?.Stats?.Missions;
	if (highScoreCache && highScoreCache.source === missions) {
		return highScoreCache.scores;
	}

	const scores = new Map<string, number>();
	for (const mission of missions ?? []) {
		if (mission.highScore > 0) {
			scores.set(mission.type, mission.highScore);
		}
	}

	highScoreCache = {source: missions, scores};
	return scores;
}

/**
 A cell that table-sort-js sorts by its data-sort value. A cell with nothing to show looks empty but holds hidden
 placeholder text, because table-sort-js mishandles cells whose text is empty (it lists a row twice).
 */
function createSortCell(sortValue: number | string, content?: string | Node): HTMLTableCellElement {
	const cell = document.createElement('td');
	cell.dataset.sort = String(sortValue);
	if (content === undefined) {
		const placeholder = document.createElement('span');
		placeholder.className = 'visually-hidden';
		placeholder.textContent = HIDDEN_NO_VALUE_TEXT;
		cell.append(placeholder);
	} else {
		cell.append(content);
	}

	return cell;
}

const createTextCell = (text: string | undefined): HTMLTableCellElement =>
	text ? createSortCell(text, text) : createSortCell(NO_VALUE_TEXT_SORT);

const createNumberCell = (value: number, text?: string): HTMLTableCellElement =>
	value > 0 ? createSortCell(value, text ?? value.toLocaleString()) : createSortCell(NO_VALUE_SORT);

type CellLayout = {alignment?: 'center' | 'end'; hiddenBelow?: 'md' | 'lg' | 'xl' | 'xxl'};

/**
 Aligns a cell's text and hides the cell below a breakpoint, the way the classes of its column's header in
 components/profile-missions.php do.
 */
function layoutCell(cell: HTMLTableCellElement, {alignment, hiddenBelow}: CellLayout): HTMLTableCellElement {
	if (alignment) {
		cell.classList.add(`text-${alignment}`);
	}

	if (hiddenBelow) {
		cell.classList.add('d-none', `d-${hiddenBelow}-table-cell`);
	}

	return cell;
}

function translate(key: string): string {
	return (window as any).dict?.[key] ?? key;
}

function getFactionName(node: RegionWithFactionIndex): string | undefined {
	if (node.systemIndex === ZARIMAN_SYSTEM_INDEX) {
		return undefined;
	}

	const dict = (window as any).dict ?? {};
	const name = getRegionFactionName(node, window.ExportFactions, dict)
		?? (node.faction && window.ExportFactions?.[node.faction]?.name);
	return name ? window.toTitleCase(name) : undefined;
}

function getLevelText(node: IRegion): string | undefined {
	if (node.maxEnemyLevel <= 0) {
		return undefined;
	}

	return node.minEnemyLevel === node.maxEnemyLevel
		? String(node.maxEnemyLevel)
		: `${node.minEnemyLevel}–${node.maxEnemyLevel}`;
}

function createDarkSectorIcon(icon: string, tooltip: string): HTMLImageElement {
	const image = document.createElement('img');
	image.className = DARK_SECTOR_ICON_CLASS;
	image.alt = tooltip;
	image.dataset.bsToggle = 'tooltip';
	image.dataset.bsTitle = tooltip;
	window.setImageSource?.(image, icon);
	return image;
}

/**
 The Dark Sector cell: one icon for each bonus the node gives (resource drop chance, affinity, and weapon affinity),
 each with its amount as a tooltip (and the first two in a tier of booster to match the amount). It sorts by the
 affinity bonus.
 */
function createDarkSectorCell(node: IRegion): HTMLTableCellElement {
	const data = node.darkSectorData;
	if (!data) {
		return createSortCell(NO_VALUE_SORT);
	}

	const toPercent = (fraction: number): number => Math.round(fraction * 100);
	const percent = (fraction: number): string => `+${toPercent(fraction)}%`;
	const tierOf = (fraction: number): BonusTier => BONUS_TIERS.find(tier => toPercent(fraction) <= tier.maxPercent)!;
	const icons = [
		createDarkSectorIcon(
			tierOf(data.resourceBonus).resourceIcon,
			`Resource drop chance ${percent(data.resourceBonus)}`,
		),
		createDarkSectorIcon(tierOf(data.xpBonus).affinityIcon, `Affinity ${percent(data.xpBonus)}`),
	];
	const weapon = WEAPON_BONUS[data.weaponXpBonusFor];
	if (weapon) {
		icons.push(createDarkSectorIcon(weapon.icon, `${weapon.label} affinity ${percent(data.weaponXpBonusVal)}`));
	}

	// Hidden text keeps the cell from counting as empty for table-sort-js, and names the column for screen readers
	const label = document.createElement('span');
	label.className = 'visually-hidden';
	label.textContent = 'Dark Sector';
	const cell = createSortCell(Math.round(data.xpBonus * 100), label);
	cell.append(...icons);
	return cell;
}

/**
 Makes the Dark Sector icons in the table, and the abbreviated header (SHORT_HEADER_CLASS), show their tooltip,
 including the icons re-created when the table is sorted (table-sort-js rebuilds rows from HTML, which would drop
 tooltips made on the icons themselves). Safe to call repeatedly for the same table.
 */
function enableMissionTooltips(table: Element | undefined): void {
	if (!(table instanceof HTMLElement) || table.dataset.missionTooltips) {
		return;
	}

	table.dataset.missionTooltips = 'true';
	createTooltip(table, {selector: `.${DARK_SECTOR_ICON_CLASS}, .${SHORT_HEADER_CLASS}`});
}

type NodeDetails = {region?: string; faction?: string; factionKey?: string; missionType?: string; tileset?: string};

/**
 The text details of a node that have columns of their own (and groups in the aggregate table). Each is left out
 where the location text left it out: the region for the Sanctuary, and the mission type for PvP.
 */
function describeNode(node: RegionWithFactionIndex): NodeDetails {
	const regionKey = node.systemIndex === FORNAX_SYSTEM_INDEX ? 'Fornax' : node.systemName;
	const faction = getFactionName(node);
	return {
		region: regionKey && node.systemIndex !== SANCTUARY_SYSTEM_INDEX ? translate(regionKey) : undefined,
		faction,
		factionKey: faction ? node.faction : undefined,
		missionType: node.missionType === PVP_MISSION_TYPE || !node.missionName
			? undefined
			: window.toTitleCase(translate(node.missionName)),
		tileset: formatTileset(getTileset(node)) || undefined,
	};
}

/**
 The cells of a node's columns that come after the profile's: region, faction, etc.
 They are empty without a node.
 */
function createNodeCells(node: IRegion | undefined, details: NodeDetails): HTMLTableCellElement[] {
	const region = node && details.region
		? createSortCell(node.systemIndex, details.region)
		: createSortCell(Number.MAX_SAFE_INTEGER);
	const level = node ? createNumberCell(node.maxEnemyLevel, getLevelText(node)) : createNumberCell(0);
	const darkSector = node ? createDarkSectorCell(node) : createSortCell(NO_VALUE_SORT);
	return [
		layoutCell(region, {alignment: 'center', hiddenBelow: 'md'}),
		layoutCell(createTextCell(details.faction), {alignment: 'center', hiddenBelow: 'lg'}),
		layoutCell(createTextCell(details.missionType), {alignment: 'center', hiddenBelow: 'md'}),
		layoutCell(level, {alignment: 'center', hiddenBelow: 'xxl'}),
		layoutCell(createNumberCell(node?.masteryExp ?? 0), {alignment: 'end', hiddenBelow: 'xxl'}),
		layoutCell(createTextCell(details.tileset), {hiddenBelow: 'xl'}),
		layoutCell(darkSector, {alignment: 'center', hiddenBelow: 'xl'}),
	];
}

/**
 Tags a row with what mission-aggregates.ts totals it by and mission-filters.ts filters it by. A detail the node
 doesn't have is left off, and so falls in that group's or filter's catch-all.
 */
function tagRow(
	tr: HTMLTableRowElement,
	mission: {Completes?: number; Tier?: number},
	details: NodeDetails,
	node: IRegion | undefined,
): void {
	tr.dataset.completions = String(mission.Completes ?? 0);
	if (mission.Tier) {
		tr.dataset.steelPath = 'true';
	}

	const {region, faction, factionKey, missionType, tileset} = details;
	if (region) {
		tr.dataset.system = region;
	}

	if (faction) {
		tr.dataset.faction = faction;
	}

	if (factionKey) {
		tr.dataset.factionKey = factionKey;
	}

	if (missionType) {
		tr.dataset.missionType = missionType;
	}

	if (tileset) {
		tr.dataset.tileset = tileset;
	}

	if (node?.darkSectorData) {
		tr.dataset.darkSector = 'true';
	}
}

/**
 Adds extra information after the upstream cells of a mission row,
 and makes tags without a known node show in teletype.
 */
export function augmentMissionRow(
	tr: HTMLTableRowElement,
	mission: {Tag: string; Completes?: number; Tier?: number},
): void {
	const [nameCell, completionsCell, steelPathCell, noteCell] = tr.cells;
	layoutCell(completionsCell, {alignment: 'end'});
	layoutCell(steelPathCell, {alignment: 'center'});
	noteCell.classList.add(NOTE_CELL_CLASS);

	const highScore = getHighScores().get(mission.Tag);
	const highScoreCell = highScore === undefined
		? createSortCell(NO_VALUE_SORT)
		: createSortCell(highScore, highScore.toLocaleString());

	const regions: Record<string, RegionWithFactionIndex> = window.ExportRegions ?? {};
	const node = Object.hasOwn(regions, mission.Tag) ? regions[mission.Tag] : undefined;
	const details = node ? describeNode(node) : {};
	tr.append(layoutCell(highScoreCell, {alignment: 'end'}), ...createNodeCells(node, details));
	tagRow(tr, mission, details, node);
	if (node) {
		const hubName = getFornaxHubName(mission.Tag, node.systemIndex, (window as any).dict ?? {});
		const nodeName = hubName || translate(node.name);
		nameCell.replaceChildren(nodeName);
		nameCell.dataset.sort = nodeName;
		if (hubName && details.missionType) {
			// Keep hub missions distinguishable when the Mission Type column is hidden.
			const missionType = document.createElement('span');
			missionType.className = 'd-block d-md-none text-body-secondary small';
			missionType.textContent = details.missionType;
			nameCell.append(missionType);
		}

		enableMissionTooltips(document.querySelector('#missions') ?? undefined);
		return;
	}

	// Nothing is known about the tag, so it is shown (and sorted) by the end of its path
	nameCell.dataset.sort = lastPathSegment(mission.Tag);
	renderInternalName(nameCell, mission.Tag);
	enableInternalNameTooltips(document.querySelector('#missions tbody') ?? undefined);
}

window.augmentMissionRow = augmentMissionRow;
