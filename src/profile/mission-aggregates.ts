/**
 The aggregate table of the Stats > Missions sub-tab: completions totalled by system, faction, mission type, or
 tileset. The pills above the table pick which one, and the table shows each group's completions and share of all
 completions, and its node clears: how many of its nodes have been cleared (and how many of those on the Steel Path)
 out of how many there are.

 This reads the rows of the Missions table, which mission-extras.ts tags with data attributes, so the totals are of
 exactly the nodes in the table. They are all of them, whatever the filters of the Missions tab hide.

 The table and pills are in components/profile-mission-aggregates.php, written out in full so that table-sort-js
 picks the table up when the page loads; this module fills in the rows.

 Called from renderProfileExtras(), after profile.ts has rendered the Missions table.
 */

import {createRow, type AggregateRow} from './aggregate-stats.js';

/**
 One way of grouping the nodes. The key is the data attribute of the Missions table rows that holds a row's group,
 and the fallback names the group of rows without one (such as nodes without a faction). The note, if any, is a caveat
 shown below the table.
 */
export type MissionGroup = {key: string; label: string; fallback: string; note?: string};

export const MISSION_GROUPS: MissionGroup[] = [
	{key: 'system', label: 'System', fallback: 'Other'},
	{
		key: 'faction',
		label: 'Faction',
		fallback: 'None',
		note: 'Invasions count towards a node\'s completions, but the faction fought in them varies. '
			+ 'Each node is counted under the faction it usually has.',
	},
	{key: 'missionType', label: 'Mission Type', fallback: 'Other'},
	{key: 'tileset', label: 'Tileset', fallback: 'None'},
];

export type GroupTotals = {nodes: number; clears: number; steelPathClears: number; completions: number};

const emptyTotals = (): GroupTotals => ({
	nodes: 0, clears: 0, steelPathClears: 0, completions: 0,
});

/**
 Totals the Missions table rows by group.
 */
export function totalMissionsByGroup(rows: Iterable<HTMLElement>, group: MissionGroup): Map<string, GroupTotals> {
	const totals = new Map<string, GroupTotals>();
	for (const row of rows) {
		const name = row.dataset[group.key] ?? group.fallback;
		if (!totals.has(name)) {
			totals.set(name, emptyTotals());
		}

		const entry = totals.get(name)!;
		const completions = Number(row.dataset.completions) || 0;
		entry.nodes++;
		entry.completions += completions;
		if (completions > 0) {
			entry.clears++;
		}

		if (row.dataset.steelPath) {
			entry.steelPathClears++;
		}
	}

	return totals;
}

const numberCell = (value: number): AggregateRow[number] => ({text: value.toLocaleString(), sortValue: value});

/**
 A row of the table: its cells, and the totals that the node clears cell (the last one) is drawn from. The cell's text
 is the same as what is drawn, without the Steel Path icon, and it sorts by the nodes cleared.
 */
export type MissionAggregateRow = {cells: AggregateRow; totals: GroupTotals};

// The Steel Path part is left out for a group without any Steel Path completions
const clearsText = (totals: GroupTotals): string =>
	`${totals.clears}${totals.steelPathClears > 0 ? ` (${totals.steelPathClears})` : ''} / ${totals.nodes}`;

function toRow(name: string, totals: GroupTotals, allCompletions: number): MissionAggregateRow {
	const share = allCompletions > 0 ? (totals.completions / allCompletions) * 100 : 0;
	return {
		cells: [
			{text: name},
			numberCell(totals.completions),
			{text: `${share.toFixed(1)}%`, sortValue: share},
			{text: clearsText(totals), sortValue: totals.clears},
		],
		totals,
	};
}

/**
 The rows of the table for a grouping: a row for each group, from the most completions to the fewest (and by name
 among equals), then the total row.
 */
export function buildMissionAggregateRows(rows: Iterable<HTMLElement>, group: MissionGroup): MissionAggregateRow[] {
	const totals = totalMissionsByGroup(rows, group);
	const overall = emptyTotals();
	for (const entry of totals.values()) {
		overall.nodes += entry.nodes;
		overall.clears += entry.clears;
		overall.steelPathClears += entry.steelPathClears;
		overall.completions += entry.completions;
	}

	const ranked = [...totals].sort(([nameA, a], [nameB, b]) =>
		(b.completions - a.completions) || nameA.localeCompare(nameB));
	return [
		...ranked.map(([name, entry]) => toRow(name, entry, overall.completions)),
		toRow('Total', overall, overall.completions),
	];
}

const STEEL_ESSENCE_ICON = '/Lotus/Interface/Icons/StoreIcons/Currency/SteelEssence.png';

// The selected grouping is kept on the container, which stays when the table is rendered again,
// as when the profile is refreshed.
const groupOf = (container: HTMLElement): MissionGroup =>
	MISSION_GROUPS.find(group => group.key === container.dataset.selectedGroup) ?? MISSION_GROUPS[0];

/**
 The node clears cell: nodes cleared, then in brackets how many of them on the Steel Path (marked by its icon, and
 left out when there are none), then how many nodes there are.
 */
function drawClears(cell: HTMLElement, totals: GroupTotals): void {
	const icon = document.createElement('img');
	icon.className = 'steel-path-icon';
	icon.alt = 'Steel Path';
	window.setImageSource?.(icon, STEEL_ESSENCE_ICON);
	if (totals.steelPathClears === 0) {
		cell.replaceChildren(clearsText(totals));
		return;
	}

	cell.replaceChildren(`${totals.clears} (`, icon, `${totals.steelPathClears}) / ${totals.nodes}`);
}

function createAlignedRow({cells, totals}: MissionAggregateRow): HTMLTableRowElement {
	const row = createRow(cells);
	for (const cell of row.querySelectorAll('td:not(:first-child)')) {
		cell.classList.add('text-end');
	}

	drawClears(row.cells[row.cells.length - 1], totals);
	return row;
}

/**
 Makes the pills switch the grouping, once.
 */
function bindGroupNav(container: HTMLElement): void {
	const nav = container.querySelector<HTMLElement>('#mission-aggregate-nav');
	if (!nav || nav.dataset.bound) {
		return;
	}

	nav.dataset.bound = 'true';
	nav.addEventListener('click', event => {
		const pill = (event.target as Element).closest<HTMLElement>('[data-group]');
		const group = MISSION_GROUPS.find(candidate => candidate.key === pill?.dataset.group);
		if (!group) {
			return;
		}

		container.dataset.selectedGroup = group.key;
		renderMissionAggregates();
	});
}

/**
 Fills the aggregate table for the selected grouping, and hides it when the Missions table has no rows.
 */
export function renderMissionAggregates(): void {
	const container = document.querySelector<HTMLElement>('#mission-aggregates');
	const tbody = document.querySelector<HTMLElement>('#mission-aggregate-rows');
	const tfoot = document.querySelector<HTMLElement>('#mission-aggregate-total');
	const heading = document.querySelector<HTMLElement>('#mission-aggregate-group');
	const note = document.querySelector<HTMLElement>('#mission-aggregate-note');
	if (!container || !tbody || !tfoot || !heading || !note) {
		return;
	}

	const selectedGroup = groupOf(container);
	const missionRows = document.querySelectorAll<HTMLElement>('#missions tbody tr');
	container.classList.toggle('d-none', missionRows.length === 0);
	for (const pill of container.querySelectorAll<HTMLElement>('[data-group]')) {
		const isSelected = pill.dataset.group === selectedGroup.key;
		pill.classList.toggle('active', isSelected);
		pill.setAttribute('aria-pressed', String(isSelected));
	}

	heading.textContent = selectedGroup.label;
	note.textContent = selectedGroup.note ?? '';
	note.classList.toggle('d-none', !selectedGroup.note);
	const rows = buildMissionAggregateRows(missionRows, selectedGroup);
	tbody.replaceChildren(...rows.slice(0, -1).map(row => createAlignedRow(row)));
	tfoot.replaceChildren(createAlignedRow(rows.at(-1)!));

	bindGroupNav(container);
}
