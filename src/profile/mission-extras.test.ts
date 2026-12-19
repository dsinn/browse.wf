import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {
	describe,
	it,
	expect,
	beforeEach,
	afterEach,
	vi,
} from 'vitest';
import {augmentMissionRow} from './mission-extras';
import {EQUIPMENT_CATEGORIES} from './stats-filters';

const RAID_TAG = '/Lotus/Types/Keys/RaidKeys/Raid01Stage03KeyItem';

function makeRow(name: string): HTMLTableRowElement {
	const row = document.createElement('tr');
	// Upstream renders: location | completions | steel path | note
	row.innerHTML = `<td>${name}</td><td>5</td><td>✓</td><td>a note</td>`;
	return row;
}

const texts = (row: HTMLTableRowElement): string[] => [...row.cells].map(cell => cell.textContent);

// Search for column headers of the Missions table, so that we don't hardcode their order in the tests. A header that
// shows an abbreviation on narrow screens has its full name as its aria-label.
const HEADERS = readFileSync(join(import.meta.dirname, '../../components/profile-missions.php'), 'utf8')
	.matchAll(/<th(?<attributes>(?:\s[^>]*)?)>(?<content>.*?)<\/th>/gsu)
	.map(match => /aria-label="(?<label>[^"]*)"/u.exec(match.groups!.attributes)?.groups!.label ?? match.groups!.content)
	.toArray();

function cellOf(row: HTMLTableRowElement, header: string): HTMLTableCellElement {
	const index = HEADERS.indexOf(header);
	if (index === -1) {
		throw new Error(`The Missions table has no ${header} column`);
	}

	return row.cells[index];
}

describe('augmentMissionRow', () => {
	let iconPaths: string[];

	beforeEach(() => {
		iconPaths = [];
		vi.stubGlobal('dict', {
			'/Lotus/Language/Locations/Cytherean': 'Cytherean',
			'/Lotus/Language/Locations/Venus': 'Venus',
			'/Lotus/Language/Missions/MissionName_Defense': 'DEFENSE',
			'/Lotus/Language/Game/FactionGrineer': 'GRINEER',
		});
		vi.stubGlobal('toTitleCase', (text: string) => text.charAt(0) + text.slice(1).toLowerCase());
		vi.stubGlobal('setImageSource', (image: HTMLImageElement, icon: string) => {
			image.dataset.icon = icon;
			iconPaths.push(icon);
		});
		vi.stubGlobal('ExportFactions', {FC_GRINEER: {name: '/Lotus/Language/Game/FactionGrineer'}});
		(window as any).ExportRegions = {
			SolNode23: {
				name: '/Lotus/Language/Locations/Cytherean',
				systemIndex: 1,
				systemName: '/Lotus/Language/Locations/Venus',
				missionType: 'MT_DEFENSE',
				missionName: '/Lotus/Language/Missions/MissionName_Defense',
				faction: 'FC_GRINEER',
				minEnemyLevel: 6,
				maxEnemyLevel: 11,
				masteryExp: 51,
				tileset: 'GrineerGalleonTileset',
			},
			SolNode24: {
				name: '/Lotus/Language/Locations/Unvisited',
				systemIndex: 1,
				systemName: '/Lotus/Language/Locations/Venus',
				missionType: 'MT_DEFENSE',
				missionName: '/Lotus/Language/Missions/MissionName_Defense',
				minEnemyLevel: 0,
				maxEnemyLevel: 0,
				masteryExp: 0,
			},
			SolNode25: {
				name: '/Lotus/Language/Locations/Dark',
				systemIndex: 1,
				systemName: '/Lotus/Language/Locations/Venus',
				missionType: 'MT_DEFENSE',
				missionName: '/Lotus/Language/Missions/MissionName_Defense',
				minEnemyLevel: 30,
				maxEnemyLevel: 30,
				masteryExp: 0,
				darkSectorData: {
					resourceBonus: 0.25,
					xpBonus: 0.18,
					weaponXpBonusFor: 'Melee',
					weaponXpBonusVal: 0.13,
				},
			},
		};
		window.profile = {
			Stats: {
				Missions: [
					{type: 'SolNode23', highScore: 1_773_000},
					{type: 'SolNode24', highScore: 0},
					{type: RAID_TAG, highScore: 12},
				],
			},
		};
	});

	afterEach(() => {
		vi.unstubAllGlobals();
		delete (window as any).ExportRegions;
		delete window.profile;
	});

	it('fills each column of the Missions table with the node\'s detail, keeping the upstream cells', () => {
		const row = makeRow('Cytherean, Venus (Defense - Grineer)');
		augmentMissionRow(row, {Tag: 'SolNode23'});

		expect(row.cells).toHaveLength(HEADERS.length);
		expect(Object.fromEntries(HEADERS.map(header => [header, cellOf(row, header).textContent]))).toEqual({
			Location: 'Cytherean',
			Region: 'Venus',
			Faction: 'Grineer',
			'Mission Type': 'Defense',
			Level: '6–11',
			'Mastery Exp': '51',
			Tileset: 'Grineer Galleon',
			'Dark Sector': 'None',
			Completions: '5',
			'Steel Path': '✓',
			'High Score': (1_773_000).toLocaleString(),
			Note: 'a note',
		});
	});

	it('tags the row with its faction, and the key of the faction for its icon', () => {
		const row = makeRow('Cytherean');
		augmentMissionRow(row, {Tag: 'SolNode23'});

		expect(row.dataset.faction).toBe('Grineer');
		expect(row.dataset.factionKey).toBe('FC_GRINEER');
	});

	it('sorts the region by its place on the star chart, and the level by its maximum', () => {
		const row = makeRow('Cytherean');
		augmentMissionRow(row, {Tag: 'SolNode23'});

		expect(cellOf(row, 'Region').dataset.sort).toBe('1');
		expect(cellOf(row, 'Level').dataset.sort).toBe('11');
		expect(cellOf(row, 'Mastery Exp').dataset.sort).toBe('51');
	});

	it('shows a single level when the minimum and maximum are the same', () => {
		const row = makeRow('Dark');
		augmentMissionRow(row, {Tag: 'SolNode25'});

		expect(cellOf(row, 'Level').textContent).toBe('30');
	});

	it('gives every cell text, even an empty-looking one, so that table-sort-js does not count it as blank', () => {
		const unvisited = makeRow('Unvisited');
		augmentMissionRow(unvisited, {Tag: 'SolNode24'});
		const unknown = makeRow(RAID_TAG);
		augmentMissionRow(unknown, {Tag: RAID_TAG});

		for (const row of [unvisited, unknown]) {
			expect(texts(row).filter(text => text === '')).toEqual([]);
		}
	});

	it('sorts empty-looking numbers below real ones', () => {
		const real = makeRow('Cytherean');
		augmentMissionRow(real, {Tag: 'SolNode23'});
		const empty = makeRow('Unvisited');
		augmentMissionRow(empty, {Tag: 'SolNode24'});

		expect(Number(cellOf(empty, 'Mastery Exp').dataset.sort)).toBeLessThan(Number(cellOf(real, 'Mastery Exp').dataset.sort));
		expect(Number(cellOf(empty, 'Level').dataset.sort)).toBeLessThan(Number(cellOf(real, 'Level').dataset.sort));
	});

	it('shows one icon for each bonus of a Dark Sector node, with its amount as a tooltip', () => {
		const row = makeRow('Dark');
		augmentMissionRow(row, {Tag: 'SolNode25'});

		const icons = [...cellOf(row, 'Dark Sector').querySelectorAll<HTMLImageElement>('img.dark-sector-icon')];
		expect(icons.map(icon => icon.dataset.bsTitle)).toEqual([
			'Resource drop chance +25%',
			'Affinity +18%',
			'Melee affinity +13%',
		]);
		expect(icons.map(icon => icon.alt)).toEqual(icons.map(icon => icon.dataset.bsTitle));
		expect(iconPaths.at(-1)).toBe(EQUIPMENT_CATEGORIES.Melee.icon);
	});

	it('picks the resource drop chance and affinity booster icons by the size of the bonus', () => {
		const iconsFor = (resourceBonus: number, xpBonus: number): string[] => {
			(window as any).ExportRegions.SolNode25.darkSectorData = {
				resourceBonus, xpBonus, weaponXpBonusFor: 'Melee', weaponXpBonusVal: 0.1,
			};
			iconPaths.length = 0;
			augmentMissionRow(makeRow('Dark'), {Tag: 'SolNode25'});
			return iconPaths.slice(0, 2).map(path => path.split('/').pop()!);
		};

		expect(iconsFor(0.1, 0.15)).toEqual(['ResourceBoosterBlueBronze.png', 'AffinityBoosterBronze.png']);
		expect(iconsFor(0.2, 0.18)).toEqual(['ResourceBoosterBlueSilver.png', 'AffinityBoosterSilver.png']);
		expect(iconsFor(0.15, 0.23)).toEqual(['ResourceBoosterBlueBronze.png', 'AffinityBoosterSilver.png']);
		expect(iconsFor(0.25, 0.26)).toEqual(['ResourceBoosterBlueGold.png', 'AffinityBoosterGold.png']);
		expect(iconsFor(0.35, 0.3)).toEqual(['ResourceBoosterBlueGold.png', 'AffinityBoosterGold.png']);
	});

	it('names the Dark Sector column in text, and sorts by the affinity bonus', () => {
		const row = makeRow('Dark');
		augmentMissionRow(row, {Tag: 'SolNode25'});

		expect(cellOf(row, 'Dark Sector').textContent).toBe('Dark Sector');
		expect(cellOf(row, 'Dark Sector').dataset.sort).toBe('18');
	});

	it('shows no icons for a node that is not a Dark Sector', () => {
		const row = makeRow('Cytherean');
		augmentMissionRow(row, {Tag: 'SolNode23'});

		expect(cellOf(row, 'Dark Sector').querySelector('img')).toBeNull();
	});

	it('sorts the high score by its number', () => {
		const row = makeRow('Cytherean');
		augmentMissionRow(row, {Tag: 'SolNode23'});

		expect(cellOf(row, 'High Score').dataset.sort).toBe('1773000');
	});

	it('looks empty for a high score that is missing or 0', () => {
		const notCompleted = makeRow('Unvisited');
		augmentMissionRow(notCompleted, {Tag: 'SolNode24'});
		const unknown = makeRow('Elsewhere');
		augmentMissionRow(unknown, {Tag: 'SolNode99'});

		for (const row of [notCompleted, unknown]) {
			expect(Number(cellOf(row, 'High Score').dataset.sort)).toBeLessThan(0);
		}
	});

	it('keeps the node name for a tag with a known region', () => {
		const row = makeRow('Cytherean');
		augmentMissionRow(row, {Tag: 'SolNode23'});

		expect(cellOf(row, 'Location').querySelector('code')).toBeNull();
		expect(cellOf(row, 'Location').dataset.sort).toBe('Cytherean');
	});

	it('shows a tag without a known region in teletype, with the full tag as a tooltip', () => {
		const row = makeRow(RAID_TAG);
		augmentMissionRow(row, {Tag: RAID_TAG});

		const code = cellOf(row, 'Location').querySelector<HTMLElement>('code.internal-name');
		expect(code?.textContent).toBe('Raid01Stage03KeyItem');
		expect(code?.dataset.bsTitle).toBe(RAID_TAG);
		expect(cellOf(row, 'High Score').textContent).toBe('12');
		expect(cellOf(row, 'Location').dataset.sort).toBe('Raid01Stage03KeyItem');
	});

	it('gives a tag without a known region the same number of cells as any other row', () => {
		const known = makeRow('Cytherean');
		augmentMissionRow(known, {Tag: 'SolNode23'});
		const unknown = makeRow(RAID_TAG);
		augmentMissionRow(unknown, {Tag: RAID_TAG});

		expect(unknown.cells).toHaveLength(known.cells.length);
	});
});
