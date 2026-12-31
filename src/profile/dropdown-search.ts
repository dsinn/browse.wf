/**
 A search box for the top of a Bootstrap dropdown menu with a long list. Typing narrows the list, Enter picks the first
 match, and the down arrow moves into the list (Bootstrap leaves the arrow keys alone in an input). The box has focus
 when the dropdown opens, and is emptied when it closes.

 The items are `.dropdown-item`s, and picking one is its own click, so whatever an item does when clicked happens on
 Enter too. An item with `data-search-skip` (such as an "All" item) is left out of a search, since it is not a match
 for anything.

 To use it, put createDropdownSearch() and createNoMatches() in the menu around the items, and call
 bindDropdownSearch() once on an element that contains the dropdowns. It listens for their events, so the dropdowns
 can be replaced afterwards.
 */

const SEARCH = '[data-role="search"]';
const NO_MATCHES = '[data-role="no-matches"]';

/**
 The search box row of a menu. The label names what is searched, for the placeholder and screen readers.
 */
export function createDropdownSearch(label: string): HTMLElement {
	const input = document.createElement('input');
	input.type = 'search';
	input.className = 'form-control form-control-sm';
	input.placeholder = `Search ${label.toLowerCase()}`;
	input.setAttribute('aria-label', `Search ${label.toLowerCase()}`);
	input.autocomplete = 'off';
	input.dataset.role = 'search';

	const wrapper = document.createElement('div');
	wrapper.className = 'dropdown-search px-2 pb-2';
	wrapper.append(input);
	return wrapper;
}

/**
 The message of a menu for a search that matches nothing, which is hidden until then.
 */
export function createNoMatches(): HTMLElement {
	const message = document.createElement('span');
	message.className = 'dropdown-item-text';
	message.dataset.role = 'no-matches';
	message.textContent = 'No matches';
	message.hidden = true;
	return message;
}

/**
 Narrows the items of a menu to the ones that have the search text (any case) in them, and shows the message when
 there are none.
 */
function searchMenu(menu: HTMLElement, query: string): void {
	const needle = query.trim().toLowerCase();
	let matches = 0;
	for (const item of menu.querySelectorAll<HTMLElement>('.dropdown-item')) {
		const isMatch = needle === '' || (!('searchSkip' in item.dataset) && item.textContent.toLowerCase().includes(needle));
		item.hidden = !isMatch;
		if (isMatch) {
			matches++;
		}
	}

	menu.querySelector<HTMLElement>(NO_MATCHES)!.hidden = matches > 0;
}

const visibleItems = (menu: HTMLElement): HTMLElement[] =>
	[...menu.querySelectorAll<HTMLElement>('.dropdown-item')].filter(item => !item.hidden);

const menuOf = (input: Element): HTMLElement => input.closest<HTMLElement>('.dropdown-menu')!;

/**
 Makes the search boxes of the dropdowns inside the container work.
 */
export function bindDropdownSearch(container: HTMLElement): void {
	const searchOf = (event: Event): HTMLInputElement | undefined => {
		const target = event.target as Element;
		return target.matches(SEARCH) ? target as HTMLInputElement : undefined;
	};

	container.addEventListener('input', event => {
		const input = searchOf(event);
		if (input) {
			searchMenu(menuOf(input), input.value);
		}
	});

	container.addEventListener('keydown', event => {
		const input = searchOf(event);
		// `isComposing` is for IME support; while an IME is in use, let it finish.
		if (!input || event.isComposing) {
			return;
		}

		const items = visibleItems(menuOf(input));
		if (event.key === 'Enter') {
			event.preventDefault();
			if (input.value.trim() !== '') {
				items[0]?.click();
			}
		} else if (event.key === 'ArrowDown') {
			event.preventDefault();
			items[0]?.focus();
		}
	});

	// Bootstrap closes a dropdown for a click inside its menu, unless it is on an input. Stopping the click here, before
	// it reaches Bootstrap's listener on the document, keeps the menu open for a click on the search row or the message.
	container.addEventListener('click', event => {
		if ((event.target as Element).closest(`.dropdown-search, ${NO_MATCHES}`)) {
			event.stopPropagation();
		}
	});

	container.addEventListener('shown.bs.dropdown', event => {
		(event.target as Element).closest('.dropdown')?.querySelector<HTMLInputElement>(SEARCH)?.focus();
	});

	container.addEventListener('hidden.bs.dropdown', event => {
		const input = (event.target as Element).closest('.dropdown')?.querySelector<HTMLInputElement>(SEARCH);
		if (!input) {
			return;
		}

		input.value = '';
		searchMenu(menuOf(input), '');
	});
}
