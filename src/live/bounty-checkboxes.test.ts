/**
 Tests for bounty-checkboxes.ts

 Verifies that daily completion checkboxes are appended to the appropriate
 syndicate bounty headings, and that the OID changes after a daily reset.
 */
import {
	describe,
	test,
	expect,
	beforeEach,
	afterEach,
	vi,
} from 'vitest';
import {mockBootstrapTooltip} from '@test/helpers/dom-helpers';
import {freezeTime} from '@test/helpers/time-helpers';
import {MOCK_TIMESTAMP} from '@test/helpers/test-constants';
import {MILLIS_PER_DAY} from '../helpers/time-helpers';
import {resetTimerRegistry} from '../timer-registry';
import {updateBountyCheckboxes} from './bounty-checkboxes';

describe('Bounty Checkboxes', () => {
	beforeEach(() => {
		vi.useFakeTimers();
		mockBootstrapTooltip();
		(globalThis as any).createCompletionToggle = vi.fn(() => document.createTextNode(''));
		updateBountyCheckboxes();
	});

	afterEach(() => {
		resetTimerRegistry();
		vi.useRealTimers();
		delete (globalThis as any).createCompletionToggle;
	});

	test('calls createCompletionToggle once per heading', () => {
		expect((globalThis as any).createCompletionToggle).toHaveBeenCalledTimes(2);
	});

	test('OID changes after a daily reset', () => {
		const oidBefore = (globalThis as any).createCompletionToggle.mock.calls[0][0];

		freezeTime(MOCK_TIMESTAMP + MILLIS_PER_DAY);
		(globalThis as any).createCompletionToggle.mockClear();
		updateBountyCheckboxes();

		const oidAfter = (globalThis as any).createCompletionToggle.mock.calls[0][0];
		expect(oidAfter).not.toBe(oidBefore);
	});

	test('each eligible heading has its own completion OID', () => {
		const oids = (globalThis as any).createCompletionToggle.mock.calls.map((c: any) => c[0]);
		expect(new Set(oids).size).toBe(2);
		for (const tag of ['EntratiLabSyndicate', 'HexSyndicate']) {
			expect(document.querySelector(`#${tag}-name #${tag}-check`)).not.toBeNull();
			expect(oids.some((oid: string) => oid.startsWith(`${tag}-check-`))).toBe(true);
		}
	});

	test('only the Cavia heading has a data warning', () => {
		expect(document.querySelectorAll('#bounties-card .data-warning')).toHaveLength(1);
		expect(document.querySelector<HTMLElement>('#EntratiLabSyndicate-name .data-warning')!.dataset.bsTitle).toBe('Bounty objectives may be incorrect.');
	});

	test('re-running updateBountyCheckboxes does not duplicate the checkbox span', () => {
		updateBountyCheckboxes();
		const heading = document.querySelector('#EntratiLabSyndicate-name');
		expect(heading!.querySelectorAll('[id="EntratiLabSyndicate-check"]').length).toBe(1);
	});

	test('silently skips missing headings', () => {
		document.querySelector('#EntratiLabSyndicate-name')!.remove();
		expect(() => {
			updateBountyCheckboxes();
		}).not.toThrow();
	});
});
