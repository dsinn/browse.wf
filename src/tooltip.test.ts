import {
	describe,
	it,
	expect,
	beforeEach,
	afterEach,
} from 'vitest';
import {mockBootstrapTooltip} from '@test/helpers/dom-helpers';
import {addTooltip, disposeTooltips} from './tooltip';

describe('tooltip', () => {
	beforeEach(() => {
		mockBootstrapTooltip();
	});

	afterEach(() => {
		(globalThis as any).bootstrap = undefined;
	});

	it('exposes addTooltip globally', () => {
		expect(typeof (globalThis as any).addTooltip).toBe('function');
	});

	it('sets data-bs-toggle to "tooltip"', () => {
		const elm = document.createElement('span');
		addTooltip(elm, 'Hello');
		expect(elm.dataset.bsToggle).toBe('tooltip');
	});

	it('sets data-bs-title to the provided title', () => {
		const elm = document.createElement('span');
		addTooltip(elm, 'Hello');
		expect(elm.dataset.bsTitle).toBe('Hello');
	});

	it('initialises a Bootstrap Tooltip instance on the element', () => {
		const elm = document.createElement('span');
		addTooltip(elm, 'Hello');
		expect((globalThis as any).bootstrap.Tooltip.getInstance(elm)).toBeTruthy();
	});

	it('disposes the tooltips inside a container, and leaves the ones outside it', () => {
		const container = document.createElement('div');
		const inside = document.createElement('span');
		const outside = document.createElement('span');
		container.append(inside);
		addTooltip(inside, 'Inside');
		addTooltip(outside, 'Outside');

		disposeTooltips(container);

		expect((globalThis as any).bootstrap.Tooltip.getInstance(inside)).toBeUndefined();
		expect((globalThis as any).bootstrap.Tooltip.getInstance(outside)).toBeTruthy();
	});
});
