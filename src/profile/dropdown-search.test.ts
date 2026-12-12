import {
	describe,
	it,
	expect,
	beforeEach,
	afterEach,
} from 'vitest';
import {bindDropdownSearch, createDropdownSearch, createNoMatches} from './dropdown-search';

describe('dropdown search', () => {
	let picks: string[];

	const items = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('.dropdown-item')];
	const shownItems = (): string[] => items().filter(item => !item.hidden).map(item => item.textContent);
	const search = (text: string): void => {
		const input = document.querySelector<HTMLInputElement>('[data-role="search"]')!;
		input.value = text;
		input.dispatchEvent(new Event('input', {bubbles: true}));
	};

	const pressInSearch = (key: string): void => {
		document.querySelector('[data-role="search"]')!.dispatchEvent(new KeyboardEvent('keydown', {key, bubbles: true}));
	};

	beforeEach(() => {
		picks = [];
		const menu = document.createElement('div');
		menu.className = 'dropdown-menu';
		const options = ['All', 'Mars', 'Venus'].map(name => {
			const item = document.createElement('button');
			item.className = 'dropdown-item';
			item.textContent = name;
			if (name === 'All') {
				item.dataset.searchSkip = 'true';
			}

			item.addEventListener('click', () => {
				picks.push(name);
			});
			return item;
		});
		menu.append(createDropdownSearch('System'), ...options, createNoMatches());

		const dropdown = document.createElement('div');
		dropdown.className = 'dropdown';
		dropdown.append(menu);
		const host = document.createElement('div');
		host.append(dropdown);
		document.body.replaceChildren(host);
		bindDropdownSearch(host);
	});

	afterEach(() => {
		document.body.replaceChildren();
	});

	it('names what is searched, for the placeholder and for screen readers', () => {
		const input = document.querySelector<HTMLInputElement>('[data-role="search"]')!;

		expect(input.placeholder).toBe('Search system');
		expect(input.getAttribute('aria-label')).toBe('Search system');
	});

	it('narrows the list to the items that have the text in them, whatever the case, and leaves out a skipped item', () => {
		expect(shownItems()).toEqual(['All', 'Mars', 'Venus']);

		search('  vEN');
		expect(shownItems()).toEqual(['Venus']);

		search('');
		expect(shownItems()).toEqual(['All', 'Mars', 'Venus']);
	});

	it('says so when nothing matches', () => {
		const message = document.querySelector<HTMLElement>('[data-role="no-matches"]')!;
		expect(message.hidden).toBe(true);

		search('zzz');
		expect(message.hidden).toBe(false);
	});

	it('picks the first match when Enter is pressed, but not when there is nothing typed or nothing matches', () => {
		pressInSearch('Enter');
		search('zzz');
		pressInSearch('Enter');
		expect(picks).toEqual([]);

		search('a');
		pressInSearch('Enter');
		expect(picks).toEqual(['Mars']);
	});

	it('leaves the keys alone while an IME is in use, as when Enter confirms its input', () => {
		search('a');
		document.querySelector('[data-role="search"]')!.dispatchEvent(
			new KeyboardEvent('keydown', {key: 'Enter', isComposing: true, bubbles: true}),
		);

		expect(picks).toEqual([]);
	});

	it('moves into the list with the down arrow', () => {
		search('ven');
		pressInSearch('ArrowDown');

		expect(document.activeElement).toBe(items().find(item => item.textContent === 'Venus'));
	});

	it('keeps the dropdown open for a click on the search row or the message, but not on an item', () => {
		const clicks: Element[] = [];
		const onDocumentClick = (event: Event): void => {
			clicks.push(event.target as Element);
		};

		document.addEventListener('click', onDocumentClick);
		try {
			document.querySelector<HTMLElement>('.dropdown-search')!.click();
			document.querySelector<HTMLElement>('[data-role="no-matches"]')!.click();
			expect(clicks).toEqual([]);

			items()[1].click();
			expect(clicks).toEqual([items()[1]]);
		} finally {
			document.removeEventListener('click', onDocumentClick);
		}
	});

	it('has focus in the search box when the dropdown opens', () => {
		document.querySelector('.dropdown')!.dispatchEvent(new Event('shown.bs.dropdown', {bubbles: true}));

		expect(document.activeElement).toBe(document.querySelector('[data-role="search"]'));
	});

	it('is emptied, with the full list back, when the dropdown closes', () => {
		search('ven');
		document.querySelector('.dropdown')!.dispatchEvent(new Event('hidden.bs.dropdown', {bubbles: true}));

		expect(document.querySelector<HTMLInputElement>('[data-role="search"]')!.value).toBe('');
		expect(shownItems()).toEqual(['All', 'Mars', 'Venus']);
	});
});
