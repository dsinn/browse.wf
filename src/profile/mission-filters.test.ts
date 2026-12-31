import {
	describe,
	it,
	expect,
	beforeEach,
	afterEach,
	vi,
} from 'vitest';
import {mockBootstrapTooltip} from '@test/helpers/dom-helpers';
import {MISSION_FILTERS, isShownByFilters, renderMissionFilters} from './mission-filters';

const row = (data: Record<string, string>): HTMLElement => {
	const element = document.createElement('tr');
	Object.assign(element.dataset, data);
	return element;
};

const picking = (key: string, value: string) => new Map([[key, value]]);
const filter = (key: string) => MISSION_FILTERS.filter(candidate => candidate.key === key);

describe('isShownByFilters', () => {
	const grineerDefense = row({faction: 'Grineer', missionType: 'Defense', completions: '5'});

	it('shows everything when nothing is picked', () => {
		expect(isShownByFilters(grineerDefense, MISSION_FILTERS, new Map())).toBe(true);
	});

	it('shows only the missions with the value picked', () => {
		expect(isShownByFilters(grineerDefense, MISSION_FILTERS, picking('faction', 'Grineer'))).toBe(true);
		expect(isShownByFilters(grineerDefense, MISSION_FILTERS, picking('faction', 'Corpus'))).toBe(false);
	});

	it('shows only the missions that have the value picked in every filter', () => {
		const picked = new Map([...picking('faction', 'Grineer'), ...picking('missionType', 'Survival')]);

		expect(isShownByFilters(grineerDefense, MISSION_FILTERS, picked)).toBe(false);
		expect(isShownByFilters(row({faction: 'Grineer', missionType: 'Survival'}), MISSION_FILTERS, picked)).toBe(true);
	});

	it('treats a mission without a detail as that filter\'s catch-all', () => {
		expect(isShownByFilters(row({}), filter('faction'), picking('faction', 'None'))).toBe(true);
		expect(isShownByFilters(row({}), filter('tileset'), picking('tileset', 'Corpus Ship'))).toBe(false);
	});

	it('tells completed from not completed by the completions, and Steel Path by its tag', () => {
		const completed = picking('completed', 'Completed');
		expect(isShownByFilters(row({completions: '3'}), filter('completed'), completed)).toBe(true);
		expect(isShownByFilters(row({completions: '0'}), filter('completed'), completed)).toBe(false);

		const steelPath = picking('steelPath', 'Steel Path');
		expect(isShownByFilters(row({steelPath: 'true'}), filter('steelPath'), steelPath)).toBe(true);
		expect(isShownByFilters(row({}), filter('steelPath'), steelPath)).toBe(false);
	});
});

describe('renderMissionFilters', () => {
	const click = (selector: string): void => {
		document.querySelector<HTMLElement>(selector)!.click();
	};

	const pick = (filterKey: string, value: string): void => {
		click(`[data-filter="${filterKey}"][data-value="${value}"]`);
	};

	const shownNames = (): string[] => [...document.querySelectorAll<HTMLTableRowElement>('#missions tbody tr')]
		.filter(tr => !tr.hidden)
		.map(tr => tr.dataset.name!);

	const valuesOf = (filterKey: string): Array<string | undefined> =>
		[...document.querySelectorAll<HTMLElement>(`[data-filter="${filterKey}"]`)].map(button => button.dataset.value);

	beforeEach(() => {
		mockBootstrapTooltip();
		vi.stubGlobal('setImageSource', (image: HTMLImageElement, icon: string) => {
			image.dataset.icon = icon;
		});

		document.body.innerHTML = `
			<div id="missions">
				<div id="mission-filters" class="d-none"></div>
				<table><tbody></tbody></table>
			</div>`;
		document.querySelector('#missions tbody')!.append(
			row({
				name: 'A', faction: 'Grineer', factionKey: 'FC_GRINEER', system: 'Venus', completions: '4',
			}),
			row({
				name: 'B', faction: 'Corpus', factionKey: 'FC_CORPUS', system: 'Venus', completions: '0',
			}),
			row({
				name: 'C', faction: 'Grineer', factionKey: 'FC_GRINEER', system: 'Mars', completions: '2', steelPath: 'true',
			}),
			row({name: 'D', system: 'Mars', completions: '0'}),
		);
		renderMissionFilters();
	});

	afterEach(() => {
		document.body.replaceChildren();
		delete window.bootstrap;
		vi.unstubAllGlobals();
	});

	it('lists the factions in Enemies tab order, with All first and the catch-all last', () => {
		expect(valuesOf('faction')).toEqual(['', 'Grineer', 'Corpus', 'None']);
	});

	it('reveals the filters when iterator toArray is unavailable', () => {
		const bar = document.querySelector('#mission-filters')!;
		bar.classList.add('d-none');
		const descriptor = Object.getOwnPropertyDescriptor(Iterator.prototype, 'toArray');
		try {
			Reflect.deleteProperty(Iterator.prototype, 'toArray');
			renderMissionFilters();
		} finally {
			if (descriptor) {
				// eslint-disable-next-line no-extend-native -- Restore the original method after simulating an older browser.
				Object.defineProperty(Iterator.prototype, 'toArray', descriptor);
			}
		}

		expect(bar.classList.contains('d-none')).toBe(false);
		expect(valuesOf('faction')).toEqual(['', 'Grineer', 'Corpus', 'None']);
	});

	it('shows the icon of a faction that has one, and none for a faction without, both with an accessible name', () => {
		const grineer = document.querySelector('button[data-filter="faction"][data-value="Grineer"]')!;
		const none = document.querySelector('button[data-filter="faction"][data-value="None"]')!;

		expect(grineer.querySelector<HTMLImageElement>('img')!.dataset.icon).toContain('FactionGrineer');
		expect(grineer.querySelector('img')!.alt).toBe('Grineer');
		expect(none.querySelector('img')).toBeNull();
		expect(none.getAttribute('aria-label')).toBe('None');
	});

	it('gives a yes/no filter the All, yes and no buttons, even when the missions are all one or the other', () => {
		expect(valuesOf('darkSector')).toEqual(['', 'Dark Sector', 'Not Dark Sector']);

		const [, yes, no] = document.querySelectorAll('button[data-filter="steelPath"]');
		expect([yes.getAttribute('aria-label'), no.getAttribute('aria-label')]).toEqual(['Steel Path', 'Not Steel Path']);
	});

	it('names the group of each filter\'s controls by the filter, for screen readers', () => {
		const groups = [...document.querySelectorAll('#mission-filter-panel [role="group"]')];

		expect(groups.map(group => document.querySelector(`#${group.getAttribute('aria-labelledby')}`)!.textContent))
			.toEqual(MISSION_FILTERS.map(({label}) => label));
	});

	it('picks the first match of a dropdown search with Enter, which filters the missions', () => {
		const systemDropdown = document.querySelector('[data-toggle-for="system"]')!.closest('.dropdown')!;
		const input = systemDropdown.querySelector<HTMLInputElement>('[data-role="search"]')!;
		// The "a" is in "All" as well, which is not a match
		input.value = 'a';
		input.dispatchEvent(new Event('input', {bubbles: true}));
		input.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true}));

		expect(shownNames()).toEqual(['C', 'D']);
		expect(document.querySelector('[data-toggle-for="system"]')!.textContent).toBe('Mars');
	});

	it('keeps the panel open when it is rendered again, and shows how many filters are picked on the Filters button', () => {
		document.querySelector('#mission-filter-panel')!.classList.add('show');
		pick('faction', 'Grineer');
		pick('completed', 'Completed');
		renderMissionFilters();

		expect(document.querySelector('#mission-filter-panel')!.classList.contains('show')).toBe(true);
		expect(document.querySelector('[data-role="toggle"]')!.getAttribute('aria-expanded')).toBe('true');
		expect(document.querySelector('[data-role="toggle"]')!.textContent).toBe('Filters (2)');
	});

	it('hides the missions that don\'t have the value picked, and shows the count', () => {
		pick('faction', 'Grineer');

		expect(shownNames()).toEqual(['A', 'C']);
		expect(document.querySelector('[data-role="count"]')!.textContent).toBe('Showing 2 of 4 missions');
		expect(document.querySelector('[data-filter="faction"][data-value="Grineer"]')!.classList.contains('active')).toBe(true);
	});

	it('announces the count to screen readers when a filter changes it', () => {
		pick('faction', 'Grineer');

		expect(document.querySelector('[role="status"]')!.textContent).toBe('Showing 2 of 4 missions');
	});

	it('picks one value of a filter at a time', () => {
		pick('faction', 'Grineer');
		pick('faction', 'Corpus');

		expect(shownNames()).toEqual(['B']);
		expect(document.querySelector('[data-filter="faction"][data-value="Grineer"]')!.classList.contains('active')).toBe(false);
	});

	it('shows only the missions that pass every filter picked, from buttons and dropdowns alike', () => {
		pick('faction', 'Grineer');
		pick('system', 'Mars');

		expect(shownNames()).toEqual(['C']);

		pick('steelPath', 'Not Steel Path');
		expect(shownNames()).toEqual([]);
	});

	it('shows the value picked in a dropdown\'s button, or All', () => {
		pick('system', 'Mars');

		expect(document.querySelector('[data-toggle-for="system"]')!.textContent).toBe('Mars');
	});

	it('shows everything of a filter again when its All is picked, and everything when the filters are cleared', () => {
		pick('faction', 'Grineer');
		pick('system', 'Mars');
		pick('faction', '');
		expect(shownNames()).toEqual(['C', 'D']);

		click('[data-role="clear"]');
		expect(shownNames()).toEqual(['A', 'B', 'C', 'D']);
		expect(document.querySelector('[data-role="clear"]')!.classList.contains('d-none')).toBe(true);
	});

	it('keeps what is picked, and hides the new rows to match, when rendered again', () => {
		pick('faction', 'Grineer');
		document.querySelector('#missions tbody')!.append(row({name: 'E', faction: 'Corpus', factionKey: 'FC_CORPUS'}));
		renderMissionFilters();

		expect(shownNames()).toEqual(['A', 'C']);
	});

	it('disposes the tooltips of the buttons it replaces when rendered again, so that none is left showing', () => {
		const oldButton = document.querySelector('button[data-filter="faction"][data-value="Grineer"]')!;
		expect(window.bootstrap.Tooltip.getInstance(oldButton)).toBeTruthy();

		renderMissionFilters();

		expect(window.bootstrap.Tooltip.getInstance(oldButton)).toBeUndefined();
		const newButton = document.querySelector('button[data-filter="faction"][data-value="Grineer"]')!;
		expect(window.bootstrap.Tooltip.getInstance(newButton)).toBeTruthy();
	});

	it('hides the bar when there are no missions', () => {
		document.querySelector('#missions tbody')!.replaceChildren();
		renderMissionFilters();

		expect(document.querySelector('#mission-filters')!.classList.contains('d-none')).toBe(true);
	});
});
