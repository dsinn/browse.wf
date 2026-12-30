import {
	describe,
	test,
	expect,
	beforeEach,
	afterEach,
	vi,
} from 'vitest';
import {mockBootstrapTooltip} from '@test/helpers/dom-helpers';
import {
	formatAlertRewards,
	makeAlertDescriptionIcon,
	makeAlertMissionIcons,
	makeAlertMissionType,
} from './alerts';

vi.mock('../public-export-fetcher.js', () => ({
	fetchExport: async () => ({}),
}));

describe('formatAlertRewards', () => {
	test('credits-only reward has no delimiter', () => {
		expect(formatAlertRewards([], 15_000)).toBe('15,000 Credits');
	});

	test('puts credits after a single reward', () => {
		expect(formatAlertRewards(['Rifle Riven Mod'], 10_000)).toBe('Rifle Riven Mod, 10,000 Credits');
	});

	test('keeps reward order and puts credits last with several rewards', () => {
		expect(formatAlertRewards(['Forma Blueprint', '50X Moonflesh', 'Orokin Catalyst'], 17_000))
			.toBe('Forma Blueprint, 50X Moonflesh, Orokin Catalyst, 17,000 Credits');
	});

	test('does not mutate the input list', () => {
		const names = ['50X Moonflesh'];
		formatAlertRewards(names, 17_000);
		expect(names).toEqual(['50X Moonflesh']);
	});

	test('formats zero credits', () => {
		expect(formatAlertRewards(['50X Moonflesh'], 0)).toBe('50X Moonflesh, 0 Credits');
	});

	test('registers itself on window for live.ts', () => {
		expect((window as any).formatAlertRewards).toBe(formatAlertRewards);
	});
});

describe('makeAlertDescriptionIcon', () => {
	beforeEach(() => {
		mockBootstrapTooltip();
		vi.stubGlobal('dict', {});
		vi.stubGlobal('osdict', {'/Lotus/Language/Alerts/LotusGiftDesc': 'A translated gift description'});
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	test('Gift of the Lotus description adds a gift with a translated tooltip', () => {
		const gift = makeAlertDescriptionIcon('/Lotus/Language/Alerts/LotusGiftDesc')!;
		expect(gift.textContent).toBe('🎁');
		expect(gift.role).toBe('img');
		expect(gift.ariaLabel).toBe('A translated gift description');
		expect(gift.dataset.bsToggle).toBe('tooltip');
		expect(gift.dataset.bsTitle).toBe('A translated gift description');
	});

	test.each([undefined, ''])('does not add an icon for a missing description %s', descText => {
		expect(makeAlertDescriptionIcon(descText)).toBeUndefined();
	});

	test.each([
		['/Lotus/Language/Alerts/LotusGiftDesc', '🎁', 'Lotus Gift'],
		['/Lotus/Language/Alerts/WaterFightAlertMissionDesc', '🔫', 'Water Fight'],
		['/Lotus/Language/Alerts/TennoUnitedAlert', 'ℹ️', 'Tenno United'],
		['/Lotus/Language/JadeShadows/EventAlertTitle', 'ℹ️', 'Jade Shadows Event'],
		['/Lotus/Language/TauPrologue/EventAlertTitle', 'ℹ️', 'Tau Prologue Event'],
		['/Lotus/Language/TauPrequel/TauPrequelFinal/TauPrequelEventAlertTitle', 'ℹ️', 'Tau Prequel Event'],
	])('uses a readable fallback and the appropriate icon for %s', (descText, emoji, title) => {
		vi.stubGlobal('osdict', {});
		const icon = makeAlertDescriptionIcon(descText)!;
		expect(icon.textContent).toBe(emoji);
		expect(icon.dataset.bsTitle).toBe(title);
		expect(icon.ariaLabel).toBe(title);
	});

	test.each([
		['/Lotus/Language/Alerts/WaterFightAlertMissionDesc', '🔫'],
		['/Lotus/Language/Alerts/TennoUnitedAlert', 'ℹ️'],
		['/Lotus/Language/JadeShadows/EventAlertTitle', 'ℹ️'],
	])('preserves the translation for %s', (descText, emoji) => {
		vi.stubGlobal('dict', {[descText]: 'An alert translation with its original casing'});
		const icon = makeAlertDescriptionIcon(descText)!;
		expect(icon.textContent).toBe(emoji);
		expect(icon.dataset.bsTitle).toBe('An alert translation with its original casing');
	});

	test('treats a translation that repeats the path as untranslated', () => {
		const descText = '/Lotus/Language/Alerts/TennoUnitedAlert';
		vi.stubGlobal('dict', {[descText]: descText});
		expect(makeAlertDescriptionIcon(descText)!.dataset.bsTitle).toBe('Tenno United');
	});
});

describe('makeAlertMissionType', () => {
	beforeEach(() => {
		mockBootstrapTooltip();
	});

	test('Defense with a wave count has a waves tooltip', () => {
		const mission = makeAlertMissionType('Defense', {missionType: 'MT_DEFENSE', maxWaveNum: 6}) as HTMLElement;
		expect(mission.textContent).toBe('Defense');
		expect(mission.dataset.bsToggle).toBe('tooltip');
		expect(mission.dataset.bsTitle).toBe('Waves: 6');
	});

	test.each([
		['Defense', {missionType: 'MT_DEFENSE'}],
		['Exterminate', {missionType: 'MT_EXTERMINATION', maxWaveNum: 227}],
		['Survival', {missionType: 'MT_SURVIVAL', maxWaveNum: 6}],
	])('%s without a Defense wave count is plain text', (name, missionInfo) => {
		expect(makeAlertMissionType(name, missionInfo)).toBe(name);
	});
});

describe('makeAlertMissionIcons', () => {
	beforeEach(() => {
		mockBootstrapTooltip();
		vi.stubGlobal('dict', {'/Lotus/Language/Alerts/LotusGiftDesc': 'A translated gift description'});
		(globalThis as any).setImageSource = (img: HTMLImageElement, icon: string) => {
			img.dataset.src = icon;
		};

		(globalThis as any).getItemNamePromise = async (uniqueName: string) =>
			({'/Lotus/Types/Keys/JadeShadows/JadeShadowQuestKeyChain': 'Jade Shadows'})[uniqueName] ?? uniqueName;
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	test('returns nothing for an alert without requirements', async () => {
		expect(await makeAlertMissionIcons({})).toEqual([]);
	});

	test.each([
		['/Lotus/Language/Alerts/LotusGiftDesc', '🎁'],
		['/Lotus/Language/Alerts/WaterFightAlertMissionDesc', '🔫'],
		['/Lotus/Language/Alerts/TennoUnitedAlert', 'ℹ️'],
	])('places the description icon directly before the required quest lock for %s', async (descText, emoji) => {
		const icons = await makeAlertMissionIcons({
			descText,
			questReq: '/Lotus/Types/Keys/JadeShadows/JadeShadowQuestKeyChain',
		});
		const [giftSpace, gift, lock] = icons;
		expect(icons).toHaveLength(3);
		expect(giftSpace).toBe(' ');
		expect((gift as HTMLElement).textContent).toBe(emoji);
		expect((lock as HTMLElement).dataset.bsTitle).toBe('Requires quest: Jade Shadows');
	});

	test.each([
		['/Lotus/Types/Keys/JadeShadows/JadeShadowQuestKeyChain', 'Jade Shadows'],
		['/Lotus/Types/Keys/TauFornaxQuestKeyChain', 'Tau Fornax'],
	])('adds a lock with the required quest name for %s', async (questRequest, questName) => {
		const [space, lock] = await makeAlertMissionIcons({questReq: questRequest});
		expect(space).toBe(' ');
		expect(lock).toBeInstanceOf(HTMLElement);
		expect((lock as HTMLElement).textContent).toBe('🔒\u{FE0E}');
		expect((lock as HTMLElement).dataset.bsTitle).toBe(`Requires quest: ${questName}`);
		expect((lock as HTMLElement).ariaLabel).toBe(`Requires quest: ${questName}`);
	});

	test.each(['archwingRequired', 'isSharkwingMission'])('adds the Archwing icon when %s is set', async flag => {
		const [space, icon] = await makeAlertMissionIcons({[flag]: true});
		expect(space).toBe(' ');
		expect((icon as HTMLElement).dataset.bsTitle).toBe('Archwing');
	});

	test('adds one Archwing icon when both Archwing flags are set', async () => {
		const icons = await makeAlertMissionIcons({archwingRequired: true, isSharkwingMission: true});
		expect(icons.filter(icon => typeof icon !== 'string')).toHaveLength(1);
	});

	test('adds the Nightmare icon when nightmare is set', async () => {
		const [space, icon] = await makeAlertMissionIcons({nightmare: true});
		expect(space).toBe(' ');
		expect((icon as HTMLElement).dataset.bsTitle).toBe('Nightmare');
	});

	test('registers itself on window for live.ts', () => {
		expect(window.makeAlertMissionIcons).toBe(makeAlertMissionIcons);
	});
});
