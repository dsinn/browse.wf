import {
	afterEach,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from 'vitest';
import {mockBootstrapTooltip} from '@test/helpers/dom-helpers';
import {addTooltip} from '../tooltip';
import {deferStatsPanel} from './deferred-render';

// Stands in for the browser: a panel "is shown" when the test says so, and idle time comes when the test says so
let observers: Array<{callback: IntersectionObserverCallback; elements: Element[]}> = [];
let idleCallbacks: Array<() => void> = [];

function showPanel(panel: Element): void {
	for (const observer of observers) {
		if (!observer.elements.includes(panel)) {
			continue;
		}

		observer.callback([{isIntersecting: true, target: panel} as unknown as IntersectionObserverEntry], {} as any);
	}
}

function becomeIdle(): void {
	const callbacks = idleCallbacks;
	idleCallbacks = [];
	for (const callback of callbacks) {
		callback();
	}
}

describe('deferStatsPanel', () => {
	let panel: HTMLElement;

	beforeEach(() => {
		observers = [];
		idleCallbacks = [];
		vi.stubGlobal('IntersectionObserver', class {
			private readonly observer: {callback: IntersectionObserverCallback; elements: Element[]};

			constructor(callback: IntersectionObserverCallback) {
				this.observer = {callback, elements: []};
				observers.push(this.observer);
			}

			observe(element: Element) {
				this.observer.elements.push(element);
			}

			disconnect() {
				this.observer.elements = [];
			}
		});
		vi.stubGlobal('requestIdleCallback', (callback: () => void) => {
			idleCallbacks.push(callback);
			return idleCallbacks.length;
		});
		vi.stubGlobal('cancelIdleCallback', (handle: number) => {
			idleCallbacks[handle - 1] = () => undefined;
		});

		document.body.innerHTML = '<div id="stats-equipment" class="stats-panel d-none"></div>';
		panel = document.querySelector('#stats-equipment')!;
	});

	afterEach(() => {
		vi.unstubAllGlobals();
		vi.useRealTimers();
	});

	it('builds a panel when its sub-tab is shown, and not before', () => {
		const render = vi.fn<() => void>();
		deferStatsPanel('equipment', render);
		expect(render).not.toHaveBeenCalled();

		showPanel(panel);

		expect(render).toHaveBeenCalledOnce();
	});

	it('builds a panel when the browser is idle, if its sub-tab is never shown', () => {
		const render = vi.fn<() => void>();
		deferStatsPanel('equipment', render);

		becomeIdle();

		expect(render).toHaveBeenCalledOnce();
	});

	it('builds a panel only once, when its sub-tab is shown and the browser is idle afterwards', () => {
		const render = vi.fn<() => void>();
		deferStatsPanel('equipment', render);

		showPanel(panel);
		becomeIdle();
		showPanel(panel);

		expect(render).toHaveBeenCalledOnce();
	});

	it('drops a build that hasn\'t run yet when the profile is rendered again', () => {
		const staleRender = vi.fn<() => void>();
		const render = vi.fn<() => void>();
		deferStatsPanel('equipment', staleRender);
		deferStatsPanel('equipment', render);

		becomeIdle();
		showPanel(panel);

		expect(staleRender).not.toHaveBeenCalled();
		expect(render).toHaveBeenCalledOnce();
	});

	it('builds a panel after the next paint in browsers without requestIdleCallback', () => {
		vi.useFakeTimers();
		vi.stubGlobal('requestIdleCallback', undefined);
		vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => setTimeout(callback, 16));
		const render = vi.fn<() => void>();
		deferStatsPanel('equipment', render);

		vi.runAllTimers();

		expect(render).toHaveBeenCalledOnce();
	});

	it.each([
		{name: 'equipment', filterBarId: 'equipment-filter-bar'},
		{name: 'enemies', filterBarId: 'enemy-filter-bar'},
	])('disposes the tooltips of the $name filter buttons straight away, before the panel is built', ({name, filterBarId}) => {
		mockBootstrapTooltip();
		document.body.insertAdjacentHTML('beforeend', `<div id="${filterBarId}"><button type="button"></button></div>`);
		const oldButton = document.querySelector<HTMLElement>(`#${filterBarId} button`)!;
		addTooltip(oldButton, 'All');

		deferStatsPanel(name, vi.fn<() => void>());

		expect(window.bootstrap.Tooltip.getInstance(oldButton)).toBeUndefined();
	});
});
