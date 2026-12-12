import {
	describe,
	it,
	expect,
	beforeEach,
	afterEach,
	vi,
} from 'vitest';
import {augmentMissionRow} from './mission-extras';
import {
	buildMissionAggregateRows,
	MISSION_GROUPS,
	renderMissionAggregates,
} from './mission-aggregates';

const group = (key: string) => MISSION_GROUPS.find(candidate => candidate.key === key)!;
const cellTexts = (row: HTMLTableRowElement): string[] => [...row.cells].map(cell => cell.textContent);

const REGIONS: Record<string, any> = {
	VenusA: {
		name: 'A', systemIndex: 1, systemName: 'Venus', missionType: 'MT_DEFENSE', missionName: 'Defense', faction: 'FC_GRINEER',
		minEnemyLevel: 1, maxEnemyLevel: 2, masteryExp: 0, tileset: 'GrineerGalleonTileset',
	},
	VenusB: {
		name: 'B', systemIndex: 1, systemName: 'Venus', missionType: 'MT_SURVIVAL', missionName: 'Survival', faction: 'FC_CORPUS',
		minEnemyLevel: 1, maxEnemyLevel: 2, masteryExp: 0, tileset: 'CorpusShipTileset',
	},
	MarsA: {
		name: 'C', systemIndex: 2, systemName: 'Mars', missionType: 'MT_DEFENSE', missionName: 'Defense', faction: 'FC_GRINEER',
		minEnemyLevel: 1, maxEnemyLevel: 2, masteryExp: 0, tileset: 'GrineerGalleonTileset',
		darkSectorData: {
			resourceBonus: 0.1, xpBonus: 0.1, weaponXpBonusFor: 'Melee', weaponXpBonusVal: 0.05,
		},
	},
	MarsB: {
		name: 'D', systemIndex: 2, systemName: 'Mars', missionType: 'MT_DEFENSE', missionName: 'Defense',
		minEnemyLevel: 1, maxEnemyLevel: 2, masteryExp: 0,
	},
};

// The Missions rows as profile.ts and augmentMissionRow() make them: Venus A 10 (Steel Path), Venus B 0, Mars A 4, Mars B 6
const MISSIONS = [
	{Tag: 'VenusA', Completes: 10, Tier: 1},
	{Tag: 'VenusB', Completes: 0},
	{Tag: 'MarsA', Completes: 4},
	{Tag: 'MarsB', Completes: 6, Tier: 1},
	{Tag: '/Lotus/Types/Keys/RaidKeys/Raid01Stage03KeyItem', Completes: 20},
];

function addMissionRows(): void {
	const tbody = document.querySelector('#missions tbody')!;
	for (const mission of MISSIONS) {
		const row = document.createElement('tr');
		row.innerHTML = `<td></td><td>${mission.Completes}</td><td>${mission.Tier ? '✓' : ''}</td><td></td>`;
		augmentMissionRow(row, mission);
		tbody.append(row);
	}
}

function addAggregateMarkup(): void {
	document.body.innerHTML = `
		<div id="mission-aggregates" class="d-none">
			<ul id="mission-aggregate-nav">
				<li><button type="button" class="active" data-group="system">System</button></li>
				<li><button type="button" data-group="faction">Faction</button></li>
			</ul>
			<table>
				<thead><tr><th id="mission-aggregate-group"></th></tr></thead>
				<tbody id="mission-aggregate-rows"></tbody>
				<tfoot id="mission-aggregate-total"></tfoot>
			</table>
			<p id="mission-aggregate-note" class="d-none"></p>
		</div>
		<div id="missions"><table><tbody></tbody></table></div>`;
}

describe('mission aggregates', () => {
	beforeEach(() => {
		vi.stubGlobal('dict', {});
		vi.stubGlobal('bootstrap', {Tooltip: vi.fn()});
		vi.stubGlobal('toTitleCase', (text: string) => text);
		vi.stubGlobal('ExportFactions', {FC_GRINEER: {name: 'Grineer'}, FC_CORPUS: {name: 'Corpus'}});
		vi.stubGlobal('ExportRegions', REGIONS);
		addAggregateMarkup();
		addMissionRows();
		renderMissionAggregates();
	});

	afterEach(() => {
		document.body.replaceChildren();
		vi.unstubAllGlobals();
	});

	describe('buildMissionAggregateRows', () => {
		const build = (key: string) => buildMissionAggregateRows(
			document.querySelectorAll<HTMLElement>('#missions tbody tr'),
			group(key),
		).map(row => row.cells.map(cell => cell.text));

		it('totals completions, share and node clears (cleared, Steel Path, all) per group, most completions first', () => {
			expect(build('system')).toEqual([
				['Other', '20', '50.0%', '1 / 1'],
				['Mars', '10', '25.0%', '2 (1) / 2'],
				['Venus', '10', '25.0%', '1 (1) / 2'],
				['Total', '40', '100.0%', '4 (2) / 5'],
			]);
		});

		it('puts rows without a detail in the group\'s catch-all', () => {
			expect(build('faction').map(row => row[0])).toEqual(['None', 'Grineer', 'Corpus', 'Total']);
		});

		it('groups by the formatted tileset', () => {
			expect(build('tileset').map(row => row[0])).toEqual(['None', 'Grineer Galleon', 'Corpus Ship', 'Total']);
		});

		it('shows 0% shares when there are no completions at all', () => {
			for (const row of document.querySelectorAll<HTMLElement>('#missions tbody tr')) {
				row.dataset.completions = '0';
			}

			expect(build('system').every(row => row[2] === '0.0%')).toBe(true);
		});
	});

	describe('renderMissionAggregates', () => {
		it('shows the table, totalled by the selected grouping', () => {
			expect(document.querySelector('#mission-aggregates')!.classList.contains('d-none')).toBe(false);
			expect(document.querySelector('#mission-aggregate-group')!.textContent).toBe('System');
			expect(cellTexts(document.querySelector<HTMLTableRowElement>('#mission-aggregate-total tr')!)[1]).toBe('40');
		});

		it('switches to the grouping of the pill that was clicked', () => {
			renderMissionAggregates();
			document.querySelector<HTMLElement>('[data-group="faction"]')!.click();

			expect(document.querySelector('#mission-aggregate-group')!.textContent).toBe('Faction');
			expect([...document.querySelectorAll<HTMLTableRowElement>('#mission-aggregate-rows tr')].map(row => row.cells[0].textContent))
				.toEqual(['None', 'Grineer', 'Corpus']);
			expect(document.querySelector('[data-group="faction"]')!.classList.contains('active')).toBe(true);
			expect(document.querySelector('[data-group="system"]')!.classList.contains('active')).toBe(false);
		});

		it('marks the pill of the selected grouping as pressed, for screen readers', () => {
			renderMissionAggregates();
			document.querySelector<HTMLElement>('[data-group="faction"]')!.click();

			expect(document.querySelector('[data-group="faction"]')!.getAttribute('aria-pressed')).toBe('true');
			expect(document.querySelector('[data-group="system"]')!.getAttribute('aria-pressed')).toBe('false');
		});

		it('shows the invasion caveat for the faction grouping only', () => {
			const note = document.querySelector('#mission-aggregate-note')!;
			expect(note.classList.contains('d-none')).toBe(true);

			document.querySelector<HTMLElement>('[data-group="faction"]')!.click();
			expect(note.classList.contains('d-none')).toBe(false);
			expect(note.textContent).toContain('Invasions');

			document.querySelector<HTMLElement>('[data-group="system"]')!.click();
			expect(note.classList.contains('d-none')).toBe(true);
		});

		it('keeps the grouping when the table is rendered again, as when the profile is refreshed', () => {
			renderMissionAggregates();
			document.querySelector<HTMLElement>('[data-group="faction"]')!.click();
			renderMissionAggregates();

			expect(document.querySelector('#mission-aggregate-group')!.textContent).toBe('Faction');
		});

		it('shows the nodes cleared on the Steel Path in the node clears, with the Steel Path icon, and sorts them by nodes cleared', () => {
			const cell = document.querySelector<HTMLTableRowElement>('#mission-aggregate-rows tr:nth-child(3)')!.cells[3];

			expect(cell.textContent).toBe('1 (1) / 2');
			expect(cell.querySelector('img')?.alt).toBe('Steel Path');
			expect(cell.dataset.sort).toBe('1');
		});

		it('leaves the Steel Path out of the node clears of a group without any, icon included', () => {
			const cell = document.querySelector<HTMLTableRowElement>('#mission-aggregate-rows tr:nth-child(1)')!.cells[3];

			expect(cell.textContent).toBe('1 / 1');
			expect(cell.querySelector('img')).toBeNull();
		});

		it('does not count its own rows, however many times it is rendered', () => {
			renderMissionAggregates();
			renderMissionAggregates();

			expect(cellTexts(document.querySelector<HTMLTableRowElement>('#mission-aggregate-total tr')!).slice(1, 4))
				.toEqual(['40', '100.0%', '4 (2) / 5']);
		});

		it('hides the table when there are no missions', () => {
			document.querySelector('#missions tbody')!.replaceChildren();
			renderMissionAggregates();

			expect(document.querySelector('#mission-aggregates')!.classList.contains('d-none')).toBe(true);
		});
	});
});
