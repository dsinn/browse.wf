import {
	describe,
	test,
	expect,
	beforeEach,
	afterEach,
	vi,
} from 'vitest';
import {MILLIS_PER_HOUR, MILLIS_PER_WEEK} from '../helpers/time-helpers';
import type {resetTimerRegistry as resetTimerRegistryFunction} from '../timer-registry';
import {findCurrentConquest, type updateWeekly as updateWeeklyFunction} from './weekly';

const THIS_WEEK = Date.UTC(2026, 10, 16);
const NEXT_WEEK = THIS_WEEK + MILLIS_PER_WEEK;

const mongoDate = (ms: number) => ({$date: {$numberLong: String(ms)}});
const labConquest = (activation: number) => ({
	Type: 'CT_LAB',
	Activation: mongoDate(activation),
	Expiry: mongoDate(activation + MILLIS_PER_WEEK),
});

describe('findCurrentConquest', () => {
	beforeEach(() => {
		vi.useFakeTimers({toFake: ['Date']});
		vi.setSystemTime(NEXT_WEEK - MILLIS_PER_HOUR);
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	test('picks this week\'s even when next week\'s is listed first', () => {
		// Not yet observed in the wild, but just in case
		const thisWeek = labConquest(THIS_WEEK);
		expect(findCurrentConquest([labConquest(NEXT_WEEK), thisWeek], 'CT_LAB')).toBe(thisWeek);
	});
});

describe('weekly notifications', () => {
	let updateWeekly: typeof updateWeeklyFunction;
	let resetTimerRegistry: typeof resetTimerRegistryFunction;
	const sendNotification = vi.fn();
	const renderArchimedeaTable = vi.fn(async () => undefined);
	const setDatum = vi.fn();
	const labelKey = '/Lotus/Language/Conquest/SolarMapLabConquestNode';

	beforeEach(async () => {
		vi.resetModules();
		vi.useFakeTimers();
		vi.setSystemTime(NEXT_WEEK - MILLIS_PER_HOUR);
		sendNotification.mockClear();
		renderArchimedeaTable.mockClear();
		setDatum.mockClear();
		localStorage.setItem('live.notif.labconquest', '1');
		vi.stubGlobal('worldState', {Conquests: [labConquest(THIS_WEEK)]});
		vi.stubGlobal('dicts_promise', Promise.resolve());
		vi.stubGlobal('ExportMissionTypes_promise', Promise.resolve());
		vi.stubGlobal('getOSDictPromise', async () => ({[labelKey]: 'Deep Archimedea'}));
		vi.stubGlobal('createCompletionToggle', () => document.createElement('span'));
		vi.stubGlobal('renderArchimedeaTable', renderArchimedeaTable);
		vi.stubGlobal('setDatum', setDatum);
		vi.stubGlobal('sendNotification', sendNotification);
		({updateWeekly} = await import('./weekly'));
		({resetTimerRegistry} = await import('../timer-registry'));
	});

	afterEach(() => {
		resetTimerRegistry();
		vi.useRealTimers();
		vi.unstubAllGlobals();
		localStorage.clear();
	});

	test('renders the first week without notifying', async () => {
		updateWeekly();
		await vi.advanceTimersByTimeAsync(0);

		expect(renderArchimedeaTable).toHaveBeenCalledOnce();
		expect(sendNotification).not.toHaveBeenCalled();
	});

	test('redraws translated content without notifying when the week is unchanged', async () => {
		updateWeekly();
		await vi.advanceTimersByTimeAsync(0);

		vi.stubGlobal('getOSDictPromise', async () => ({[labelKey]: 'Archimédée profonde'}));
		updateWeekly();
		await vi.advanceTimersByTimeAsync(0);

		expect(setDatum).toHaveBeenLastCalledWith('labConquest-header', 'Archimédée profonde', NEXT_WEEK);
		expect(renderArchimedeaTable).toHaveBeenCalledTimes(2);
		expect(sendNotification).not.toHaveBeenCalled();
	});

	test('notifies once at the weekly reset and stays silent on subsequent updates', async () => {
		updateWeekly();
		await vi.advanceTimersByTimeAsync(0);

		vi.stubGlobal('worldState', {Conquests: [labConquest(NEXT_WEEK)]});
		vi.setSystemTime(NEXT_WEEK);
		await vi.advanceTimersByTimeAsync(250);
		expect(sendNotification).toHaveBeenCalledExactlyOnceWith('It\'s a new week. Deep Archimedea refreshed.');

		updateWeekly();
		await vi.advanceTimersByTimeAsync(0);
		expect(renderArchimedeaTable).toHaveBeenCalledTimes(3);
		expect(sendNotification).toHaveBeenCalledTimes(1);
	});
});
