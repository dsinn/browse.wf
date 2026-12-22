/**
 Filters for the Missions tab table: a row of buttons/icons of which one is picked at a time, and "All" to pick none.
 There is a group for each filter, in a panel that is collapsed until opened. A filter with many values
 (region, mission type, tileset) is a dropdown list instead, with a search box (see dropdown-search.ts),
 and one with a yes or no (completed, Steel Path, Dark Sector) has a ✔ and a ❌ button.

 A mission shows when it has the picked value of every filter that has one picked.

 This reads the rows of the Missions table, which mission-extras.ts tags with data attributes, and hides the ones that
 don't match with the `hidden` attribute. (Not a style, which table-sort-js reads as "leave this row out of the sort",
 and so would leave the row out of place when it is shown again.) The bar is in components/profile-missions.php; this
 module fills it in.
 */

import type {TFaction} from 'warframe-public-export-plus';
import {ENEMY_FACTION_TO_TFACTION, FACTION_ICON_PATHS} from '../faction-icons.js';
import {addTooltip, disposeTooltips} from '../tooltip.js';
import {bindDropdownSearch, createDropdownSearch, createNoMatches} from './dropdown-search.js';
import {MISSION_GROUPS} from './mission-aggregates.js';
import {ENEMY_FACTIONS} from './stats-filters.js';

type FilterKind = 'buttons' | 'yesNo' | 'dropdown';
type ChoiceDisplay = {icon?: string; label?: string; order?: number};

type MissionFilter = {
	key: string;
	label: string;
	kind: FilterKind;
	valueOf: (row: HTMLElement) => string;
	displayOf?: (row: HTMLElement) => ChoiceDisplay;
	// Emoji for values that have no icon
	emojis?: Record<string, string>;
	// The values of a yes/no filter
	yes?: string;
	no?: string;
};

// A button to pick a value: what it shows, either an icon, an emoji (in a class if it needs one), or else the value
type Choice = ChoiceDisplay & {value: string; emoji?: string; emojiClass?: string};

const fallbackOf = (key: string): string => MISSION_GROUPS.find(group => group.key === key)?.fallback ?? 'Other';

const attributeFilter = (key: string, label: string, kind: FilterKind): MissionFilter => ({
	key,
	label,
	kind,
	valueOf: row => row.dataset[key] ?? fallbackOf(key),
});

const yesNoFilter = (key: string, yes: string, no: string, isYes: (row: HTMLElement) => boolean): MissionFilter => ({
	key,
	label: yes,
	kind: 'yesNo',
	yes,
	no,
	valueOf: row => (isYes(row) ? yes : no),
});

function factionDisplay(row: HTMLElement): ChoiceDisplay {
	const {faction, factionKey} = row.dataset;
	// Published IDs match even when the profile is displayed in another language.
	const order = ENEMY_FACTIONS.findIndex(entry => entry.tooltip === faction
		|| (factionKey && entry.factions.some(name => ENEMY_FACTION_TO_TFACTION[name] === factionKey)));
	return {
		order: order === -1 ? undefined : order,
		label: ENEMY_FACTIONS[order]?.label,
		icon: FACTION_ICON_PATHS[factionKey as TFaction],
	};
}

export const MISSION_FILTERS: MissionFilter[] = [
	{
		...attributeFilter('faction', 'Faction', 'buttons'),
		displayOf: factionDisplay,
		emojis: {None: '🚫'},
	},
	yesNoFilter('completed', 'Completed', 'Not Completed', row => Number(row.dataset.completions) > 0),
	yesNoFilter('steelPath', 'Steel Path', 'Not Steel Path', row => Boolean(row.dataset.steelPath)),
	yesNoFilter('darkSector', 'Dark Sector', 'Not Dark Sector', row => Boolean(row.dataset.darkSector)),
	attributeFilter('system', 'Region', 'dropdown'),
	attributeFilter('missionType', 'Mission Type', 'dropdown'),
	attributeFilter('tileset', 'Tileset', 'dropdown'),
];

// The value picked in each filter (a filter with none picked has no entry). It is kept with the bar, which stays when
// the filters are rendered again, as when the profile is refreshed.
const pickedByBar = new WeakMap<HTMLElement, Map<string, string>>();

function pickedFrom(bar: HTMLElement): Map<string, string> {
	let picked = pickedByBar.get(bar);
	if (!picked) {
		picked = new Map();
		pickedByBar.set(bar, picked);
	}

	return picked;
}

// ✔ with the variation selector that asks for the text form of the character.
// Without it macOS may draw the colour emoji, which ignores the CSS colour.
const CHECK_MARK = '✔\u{FE0E}';

// What the "All" button has as its value
const ALL = '';
const PANEL_ID = 'mission-filter-panel';

/**
 Whether a mission has the picked value of every filter that has one picked.
 */
export function isShownByFilters(row: HTMLElement, filters: MissionFilter[], pickedValues: Map<string, string>): boolean {
	return filters.every(filter => {
		const value = pickedValues.get(filter.key);
		return value === undefined || filter.valueOf(row) === value;
	});
}

/**
 The buttons of a filter: for a yes/no filter always the yes and the no, and else the distinct values among the rows
 ordered by the filter's display order, then alphabetically, with the catch-all (such as "None") last.
 */
function listChoices(filter: MissionFilter, rows: HTMLElement[]): Choice[] {
	if (filter.kind === 'yesNo') {
		return [
			{value: filter.yes!, emoji: CHECK_MARK, emojiClass: 'filter-yes'},
			{value: filter.no!, emoji: '❌', emojiClass: 'filter-no'},
		];
	}

	const choices = new Map<string, Choice>();
	for (const row of rows) {
		const value = filter.valueOf(row);
		const choice: Choice = choices.get(value) ?? {value, emoji: filter.emojis?.[value]};
		const display = filter.displayOf?.(row);
		choice.icon ??= display?.icon;
		choice.label ??= display?.label;
		choice.order ??= display?.order;
		choices.set(value, choice);
	}

	const fallback = fallbackOf(filter.key);
	// eslint-disable-next-line unicorn/prefer-iterator-to-array -- Safari 18.3 lacks iterator helpers.
	return [...choices.values()].sort((a, b) => Number(a.value === fallback) - Number(b.value === fallback)
		|| (a.order ?? Number.MAX_SAFE_INTEGER) - (b.order ?? Number.MAX_SAFE_INTEGER)
		|| a.value.localeCompare(b.value));
}

function createButton(filter: MissionFilter, value: string, className: string): HTMLButtonElement {
	const button = document.createElement('button');
	button.type = 'button';
	button.className = className;
	button.dataset.filter = filter.key;
	button.dataset.value = value;
	return button;
}

function createEmoji(emoji: string, emojiClass?: string): HTMLElement {
	const span = document.createElement('span');
	span.className = emojiClass ? `filter-emoji ${emojiClass}` : 'filter-emoji';
	span.textContent = emoji;
	return span;
}

/**
 A button shows its icon, emoji, or text. A shortened text label keeps the full value in the tooltip.
 */
function createChoice(filter: MissionFilter, {value, icon, emoji, emojiClass, label}: Choice): HTMLButtonElement {
	const button = createButton(filter, value, 'stats-filter-btn');
	if (icon) {
		const image = document.createElement('img');
		image.alt = value;
		window.setImageSource(image, icon);
		button.append(image);
	} else if (emoji) {
		button.append(createEmoji(emoji, emojiClass));
		button.setAttribute('aria-label', value);
	} else {
		const text = document.createElement('span');
		text.className = 'filter-text';
		text.textContent = label ?? value;
		button.append(text);
	}

	if (icon || emoji || label) {
		addTooltip(button, value);
	}

	return button;
}

function createAllChoice(filter: MissionFilter): HTMLButtonElement {
	const button = createButton(filter, ALL, 'stats-filter-btn');
	button.append(createEmoji('∞'));
	button.setAttribute('aria-label', 'All');
	addTooltip(button, 'All');
	return button;
}

function createChoiceButtons(filter: MissionFilter, choices: Choice[]): HTMLElement {
	const buttons = document.createElement('span');
	buttons.className = 'stats-filter-bar mb-0';
	buttons.append(createAllChoice(filter), ...choices.map(choice => createChoice(filter, choice)));
	return buttons;
}

function createDropdown(filter: MissionFilter, choices: Choice[]): HTMLElement {
	const toggle = document.createElement('button');
	toggle.type = 'button';
	toggle.className = 'btn btn-sm btn-secondary dropdown-toggle mission-filter-select';
	toggle.dataset.bsToggle = 'dropdown';
	toggle.dataset.toggleFor = filter.key;

	const items = [ALL, ...choices.map(({value}) => value)].map(value => {
		const item = createButton(filter, value, 'dropdown-item');
		item.textContent = value === ALL ? 'All' : value;
		if (value === ALL) {
			item.dataset.searchSkip = 'true';
		}

		return item;
	});

	const menu = document.createElement('div');
	menu.className = 'dropdown-menu mission-filter-menu';
	menu.append(createDropdownSearch(filter.label), ...items, createNoMatches());

	const dropdown = document.createElement('div');
	dropdown.className = 'dropdown';
	dropdown.append(toggle, menu);
	return dropdown;
}

// A filter's group in the panel: its name, then its buttons or dropdown
function createFilterGroup(filter: MissionFilter, choices: Choice[]): HTMLElement {
	const label = document.createElement('span');
	label.id = `mission-filter-label-${filter.key}`;
	label.className = 'mission-filter-label small';
	label.textContent = filter.label;

	const group = document.createElement('div');
	group.className = 'd-flex align-items-center mb-1';
	group.setAttribute('role', 'group');
	group.setAttribute('aria-labelledby', label.id);
	group.append(
		label,
		filter.kind === 'dropdown' ? createDropdown(filter, choices) : createChoiceButtons(filter, choices),
	);
	return group;
}

/**
 The part that is always shown: the button that opens and closes the panel, how many missions show, and a link to
 clear the filters.
 */
function createSummary(isOpen: boolean): HTMLElement {
	const toggle = document.createElement('button');
	toggle.type = 'button';
	toggle.className = 'btn btn-sm btn-primary mission-filter-toggle';
	toggle.dataset.bsToggle = 'collapse';
	toggle.dataset.bsTarget = `#${PANEL_ID}`;
	toggle.dataset.role = 'toggle';
	toggle.setAttribute('aria-controls', PANEL_ID);
	toggle.setAttribute('aria-expanded', String(isOpen));
	toggle.classList.toggle('collapsed', !isOpen);

	const count = document.createElement('span');
	count.className = 'small text-body-secondary mx-3';
	count.dataset.role = 'count';
	count.setAttribute('role', 'status');

	const clear = document.createElement('button');
	clear.type = 'button';
	clear.className = 'btn btn-sm btn-link p-0';
	clear.dataset.role = 'clear';
	clear.textContent = 'Clear filters';

	const summary = document.createElement('div');
	summary.className = 'd-flex align-items-center mb-2';
	summary.append(toggle, count, clear);
	return summary;
}

/**
 Hides the missions that don't match, and brings the controls in line with what is picked: which buttons are on, what
 each dropdown says, and how many missions show.
 */
function applyFilters(bar: HTMLElement): void {
	const picked = pickedFrom(bar);
	const rows = [...document.querySelectorAll<HTMLElement>('#missions tbody tr')];
	let shown = 0;
	for (const row of rows) {
		row.hidden = !isShownByFilters(row, MISSION_FILTERS, picked);
		if (!row.hidden) {
			shown++;
		}
	}

	for (const button of bar.querySelectorAll<HTMLElement>('[data-filter][data-value]')) {
		const isOn = (picked.get(button.dataset.filter!) ?? ALL) === button.dataset.value;
		button.classList.toggle('active', isOn);
		button.setAttribute('aria-pressed', String(isOn));
	}

	for (const toggle of bar.querySelectorAll<HTMLElement>('[data-toggle-for]')) {
		const filter = MISSION_FILTERS.find(candidate => candidate.key === toggle.dataset.toggleFor)!;
		const value = picked.get(filter.key);
		toggle.textContent = value ?? 'All';
		toggle.classList.toggle('active', value !== undefined);
	}

	const toggle = bar.querySelector('[data-role="toggle"]')!;
	toggle.textContent = picked.size > 0 ? `Filters (${picked.size})` : 'Filters';

	bar.querySelector('[data-role="count"]')!.textContent = `Showing ${shown} of ${rows.length} missions`;
	bar.querySelector('[data-role="clear"]')!.classList.toggle('d-none', picked.size === 0);
}

function bindControls(bar: HTMLElement): void {
	if (bar.dataset.bound) {
		return;
	}

	bar.dataset.bound = 'true';
	bindDropdownSearch(bar);
	bar.addEventListener('click', event => {
		const picked = pickedFrom(bar);
		const target = event.target as Element;
		const button = target.closest<HTMLElement>('[data-filter][data-value]');
		if (button) {
			const {filter, value} = button.dataset;
			if (value === ALL) {
				picked.delete(filter!);
			} else {
				picked.set(filter!, value!);
			}

			// The picked item is hidden with its menu, which would leave keyboard focus nowhere
			button.closest('.dropdown')?.querySelector<HTMLElement>('[data-toggle-for]')?.focus();
		} else if (target.closest('[data-role="clear"]')) {
			picked.clear();
		} else {
			return;
		}

		applyFilters(bar);
	});
}

/**
 Fills the filter bar with the values the Missions table has, and applies what is picked. A picked value that the
 table no longer has (after the profile is refreshed) is dropped.
 */
export function renderMissionFilters(): void {
	const bar = document.querySelector<HTMLElement>('#mission-filters');
	if (!bar) {
		return;
	}

	const picked = pickedFrom(bar);
	// The panel stays open (or closed) when the filters are rendered again
	const isOpen = bar.querySelector(`#${PANEL_ID}`)?.classList.contains('show') ?? false;
	const rows = [...document.querySelectorAll<HTMLElement>('#missions tbody tr')];
	const groups: HTMLElement[] = [];
	for (const filter of MISSION_FILTERS) {
		const choices = listChoices(filter, rows);
		if (choices.every(({value}) => value !== picked.get(filter.key))) {
			picked.delete(filter.key);
		}

		groups.push(createFilterGroup(filter, choices));
	}

	const panel = document.createElement('div');
	panel.id = PANEL_ID;
	panel.className = isOpen ? 'collapse show' : 'collapse';
	panel.append(...groups);

	bar.classList.toggle('d-none', rows.length === 0);
	disposeTooltips(bar);
	bar.replaceChildren(createSummary(isOpen), panel);
	bindControls(bar);
	applyFilters(bar);
}
