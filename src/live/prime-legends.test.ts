import {
	afterEach,
	beforeEach,
	describe,
	expect,
	test,
	vi,
} from 'vitest';
import {mockBootstrapTooltip} from '@test/helpers/dom-helpers';
import {exportCache} from '../public-export-fetcher';
import {initPrimeLegends} from './prime-legends';

const dictPromise = Promise.resolve({pack: 'Frost Prime: Strike Pack', noggle: 'Frost Prime Noggle', scarf: 'Misa Prime Syandana'});
const pack = {ItemType: '/Lotus/Types/StoreItems/Packages/MegaPrimeVault/MegaPrimeVaultLegends/LegendsFrostPrimeStrikePack', PrimePrice: 4};
const noggle = {ItemType: '/Lotus/StoreItems/Types/Items/ShipDecos/FrostPrimeBobbleHead', PrimePrice: 1};
const scarf = {ItemType: '/Lotus/StoreItems/Upgrades/Skins/Scarves/PrimeScarf', PrimePrice: 2};

function offers() {
	return Array.from(document.querySelectorAll('#prime-legends-items tr'), row =>
		Array.from(row.querySelectorAll('td'), cell => cell.textContent));
}

describe('Prime Legends', () => {
	beforeEach(() => {
		mockBootstrapTooltip();
		vi.stubGlobal('setImageSource', vi.fn());
		vi.stubGlobal('ExportImages', {});
		exportCache.set('ExportImages', Promise.resolve({}));
		exportCache.set('ExportTextIcons', Promise.resolve({PRIME_TOKEN: {DIT_AUTO: '/Lotus/PrimeToken.png'}}));
		vi.stubGlobal('worldState', {PrimeVaultTraders: [{PrimeLegendsManifest: [pack, noggle, scarf]}]});
		vi.stubGlobal('dict', undefined);
		exportCache.set('ExportBundles', Promise.resolve({[pack.ItemType]: {name: 'pack'}}));
		exportCache.set('ExportResources', Promise.resolve({'/Lotus/Types/Items/ShipDecos/FrostPrimeBobbleHead': {name: 'noggle'}}));
		exportCache.set('ExportCustoms', Promise.resolve({'/Lotus/Upgrades/Skins/Scarves/PrimeScarf': {name: 'scarf'}}));
	});

	afterEach(() => {
		vi.unstubAllGlobals();
		exportCache.clear();
	});

	test('resolves the exported icon once across refreshes', async () => {
		const update = initPrimeLegends(dictPromise);
		await update();
		await update();
		expect(window.setImageSource).toHaveBeenCalledExactlyOnceWith(expect.any(HTMLImageElement), '/Lotus/PrimeToken.png');
	});

	test('renders offers when the icon lookup fails', async () => {
		exportCache.set('ExportTextIcons', Promise.reject(new Error('Offline')));
		const update = initPrimeLegends(dictPromise);
		await update();
		expect(offers()).toHaveLength(3);
	});

	test('reuses the pending page dictionary when inventory arrives first', async () => {
		const pending = Promise.withResolvers<Record<string, string>>();
		vi.stubGlobal('getDictPromise', vi.fn());
		const update = initPrimeLegends(pending.promise);
		const rendering = update();
		pending.resolve({pack: 'Pack de Frost Prime'});
		await rendering;
		expect(window.getDictPromise).not.toHaveBeenCalled();
		expect(offers()).toContainEqual(['Pack de Frost Prime', '4']);
	});

	test('resolves names and prices across all three export sources', async () => {
		const update = initPrimeLegends(dictPromise);
		await update();
		const rows = offers();
		expect(rows).toContainEqual(['Frost Prime: Strike Pack', '4']);
		expect(rows).toContainEqual(['Frost Prime Noggle', '1']);
		expect(rows).toContainEqual(['Misa Prime Syandana', '2']);
	});

	test('shows full paths in tooltips and preserves plain item names verbatim', async () => {
		exportCache.set('ExportBundles', Promise.resolve({}));
		exportCache.set('ExportResources', Promise.resolve({
			'/Lotus/Types/Items/ShipDecos/FrostPrimeBobbleHead': {name: 'Noggle Statue - Frost Prime'},
		}));
		vi.stubGlobal('dict', {scarf: '/Lotus/Language/Items/MisaPrimeSyandanaName'});
		const update = initPrimeLegends(dictPromise);
		await update();
		expect(offers()).toContainEqual(['Noggle Statue - Frost Prime', '1']);
		const names = document.querySelectorAll<HTMLElement>('#prime-legends-items [data-bs-title]');
		const paths = new Map(Array.from(names, element => [element.textContent, element.dataset.bsTitle]));
		expect(paths.get('LegendsFrostPrimeStrikePack')).toBe(pack.ItemType);
		expect(paths.get('MisaPrimeSyandanaName')).toBe('/Lotus/Language/Items/MisaPrimeSyandanaName');
	});

	test('keeps prices and translated offers when an item or its path is missing', async () => {
		exportCache.set('ExportBundles', Promise.resolve({}));
		vi.stubGlobal('worldState', {PrimeVaultTraders: [{PrimeLegendsManifest: [pack, {PrimePrice: 3}, scarf]}]});
		const update = initPrimeLegends(dictPromise);
		await update();
		const rows = offers();
		expect(rows).toContainEqual(['LegendsFrostPrimeStrikePack', '4']);
		expect(rows).toContainEqual([expect.any(String), '3']);
		expect(rows).toContainEqual(['Misa Prime Syandana', '2']);
	});

	test('filters by substring across refreshes and clears the search', async () => {
		const update = initPrimeLegends(dictPromise);
		await update();
		const search = document.querySelector<HTMLInputElement>('#prime-legends-search')!;
		const visible = () => document.querySelectorAll('#prime-legends-items tr:not([hidden])');
		search.value = 'oSt Pr';
		search.dispatchEvent(new Event('input'));
		expect(visible()).toHaveLength(2);
		vi.stubGlobal('worldState', {PrimeVaultTraders: [{PrimeLegendsManifest: [scarf]}]});
		await update();
		expect(visible()).toHaveLength(0);
		document.querySelector<HTMLButtonElement>('#prime-legends-clear')!.click();
		expect(search.value).toBe('');
		expect(visible()).toHaveLength(1);
	});

	test.each(['manual reset', 'inventory change'])('restores manifest order within the active search on %s', async reason => {
		const update = initPrimeLegends(dictPromise);
		await update();
		const search = document.querySelector<HTMLInputElement>('#prime-legends-search')!;
		search.value = 'frost';
		search.dispatchEvent(new Event('input'));

		// Simulate table-sort-js sorting the two matching offers by cost.
		const items = document.querySelector<HTMLTableSectionElement>('#prime-legends-items')!;
		const table = items.closest('table')!;
		table.classList.add('table-processed');
		table.tHead!.rows[0].cells[1].click();
		items.prepend(items.rows[1]);

		const reset = document.querySelector<HTMLButtonElement>('#prime-legends-reset')!;
		if (reason === 'manual reset') {
			reset.click();
		} else {
			vi.stubGlobal('worldState', {PrimeVaultTraders: [{PrimeLegendsManifest: [scarf, pack, noggle]}]});
			await update();
		}

		expect(reset.disabled).toBe(true);
		expect(search.value).toBe('frost');
		expect([...items.rows].filter(row => !row.hidden).map(row => row.cells[0].textContent)).toEqual([
			'Frost Prime: Strike Pack',
			'Frost Prime Noggle',
		]);
	});

	test('keeps existing rows when a new world state has the same offers', async () => {
		const update = initPrimeLegends(dictPromise);
		await update();
		const items = document.querySelector<HTMLTableSectionElement>('#prime-legends-items')!;
		const rows = [...items.rows];
		vi.stubGlobal('worldState', {PrimeVaultTraders: [{PrimeLegendsManifest: [{...pack}, {...noggle}, {...scarf}]}]});
		await update();
		for (const [index, row] of rows.entries()) {
			expect(items.rows[index]).toBe(row);
		}
	});

	test('updates prices even when names and order stay the same', async () => {
		const update = initPrimeLegends(dictPromise);
		await update();
		vi.stubGlobal('worldState', {PrimeVaultTraders: [{PrimeLegendsManifest: [{...pack, PrimePrice: 3}, noggle, scarf]}]});
		await update();
		expect(offers()[0]).toEqual(['Frost Prime: Strike Pack', '3']);
	});

	test('refreshes translations without duplicating offers', async () => {
		const update = initPrimeLegends(dictPromise);
		await update();
		vi.stubGlobal('dict', {pack: 'Pack de Frost Prime'});
		await update();
		expect(offers()).toHaveLength(3);
		expect(offers()).toContainEqual(['Pack de Frost Prime', '4']);
	});

	test.each([
		{scenario: 'missing trader', traders: []},
		{scenario: 'missing manifest', traders: [{}]},
		{scenario: 'empty manifest', traders: [{PrimeLegendsManifest: []}]},
	])('clears previous offers on refresh with $scenario', async ({traders}) => {
		const update = initPrimeLegends(dictPromise);
		await update();
		expect(offers()).toHaveLength(3);
		vi.stubGlobal('worldState', {PrimeVaultTraders: traders});
		await update();
		expect(offers()).toEqual([]);
	});

	test('renders offers when inventory returns', async () => {
		vi.stubGlobal('worldState', {PrimeVaultTraders: []});
		const update = initPrimeLegends(dictPromise);
		await update();
		vi.stubGlobal('worldState', {PrimeVaultTraders: [{PrimeLegendsManifest: [scarf]}]});
		await update();
		expect(offers()).toEqual([['Misa Prime Syandana', '2']]);
	});

	test('an in-flight refresh cannot overwrite a newer inventory', async () => {
		const pending = Promise.withResolvers<Record<string, unknown>>();
		exportCache.set('ExportBundles', pending.promise);
		const update = initPrimeLegends(dictPromise);
		const previous = update();
		vi.stubGlobal('worldState', {PrimeVaultTraders: [{PrimeLegendsManifest: [scarf]}]});
		exportCache.set('ExportBundles', Promise.resolve({}));
		await update();
		pending.resolve({});
		await previous;
		expect(offers()).toEqual([['Misa Prime Syandana', '2']]);
	});
});
