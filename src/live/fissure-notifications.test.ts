import {
	afterEach,
	beforeEach,
	expect,
	test,
	vi,
} from 'vitest';
import {mockBootstrapTooltip} from '@test/helpers/dom-helpers';
import {withTranslationFallback} from '../translation-fallback';
import type {resetTimerRegistry as resetTimerRegistryFunction} from '../timer-registry';
import type {updateFissures as updateFissuresFunction} from './fissures';

function mission(id: string, node: string, {
	isHard = false, activation = -1000, expiry = 20_000, tier = 'VoidT6',
} = {}) {
	const now = Date.now();
	return {
		_id: {$oid: id},
		Node: node,
		Hard: isHard,
		Activation: {$date: {$numberLong: String(now + activation)}},
		Expiry: {$date: {$numberLong: String(now + expiry)}},
		MissionType: node === 'TauNode152' ? 'MT_SURVIVAL' : 'MT_DEFENSE',
		Modifier: tier,
	};
}

function storm(id: string, tier = 'VoidT1') {
	return {...mission(id, 'CrewBattleNode518'), ActiveMissionTier: tier};
}

let updateFissures: typeof updateFissuresFunction;
let resetTimerRegistry: typeof resetTimerRegistryFunction;
let snapshot: {ActiveMissions: Array<ReturnType<typeof mission>>; VoidStorms: Array<ReturnType<typeof storm>>};
let sendNotification: ReturnType<typeof vi.fn>;

beforeEach(async () => {
	// Each test starts with fresh playability tracking and its own expiry timers.
	vi.resetModules();
	vi.useFakeTimers();
	sendNotification = vi.fn();
	vi.stubGlobal('sendNotification', sendNotification);
	vi.stubGlobal('fissureTiers', {VoidT1: 'Lith', VoidT3: 'Neo', VoidT6: 'Omnia'});
	vi.stubGlobal('toTitleCase', (s: string) => s.replaceAll(/\b\w/gu, c => c.toUpperCase()));
	vi.stubGlobal('createExpiryBadge', () => document.createElement('span'));
	vi.stubGlobal('setImageSource', vi.fn());
	vi.stubGlobal('getDictPromise', async () => withTranslationFallback({
		'/Lotus/Language/Missions/MissionName_Railjack': 'Skirmish',
	}));
	mockBootstrapTooltip();
	snapshot = {ActiveMissions: [], VoidStorms: []};
	vi.stubGlobal('worldState', snapshot);
	({updateFissures} = await import('./fissures'));
	({resetTimerRegistry} = await import('../timer-registry'));
});

afterEach(() => {
	resetTimerRegistry();
	vi.useRealTimers();
	vi.unstubAllGlobals();
	localStorage.clear();
});

test('does not notify for playable missions in the first snapshot', async () => {
	snapshot.ActiveMissions.push(mission('first-harvest', 'TauNode155'));
	snapshot.VoidStorms.push(storm('first-storm'));
	localStorage.setItem('live.filter.fissures.MT_HARVEST', '2');
	localStorage.setItem('live.filter.rj-fissures.Railjack', '2');

	await updateFissures();

	expect(sendNotification).not.toHaveBeenCalled();
});

test('does not notify for mission types without a subscription', async () => {
	localStorage.setItem('live.filter.fissures.MT_HARVEST', '2');
	await updateFissures();

	snapshot.ActiveMissions.push(mission('defense', 'SolNode17', {tier: 'VoidT3'}));
	await updateFissures();

	expect(sendNotification).not.toHaveBeenCalled();
});

test('does not notify for disabled Steel Path and Railjack tiers', async () => {
	localStorage.setItem('live.filter.sp-fissures.MT_SURVIVAL', '2');
	localStorage.setItem('live.filter.sp-fissures.VoidT3', '0');
	localStorage.setItem('live.filter.rj-fissures.Railjack', '2');
	localStorage.setItem('live.filter.rj-fissures.VoidT3', '0');
	await updateFissures();

	snapshot.ActiveMissions.push(mission('sandstorm', 'TauNode152', {isHard: true, tier: 'VoidT3'}));
	snapshot.VoidStorms.push(storm('disabled-tier-storm', 'VoidT3'));
	await updateFissures();

	expect(sendNotification).not.toHaveBeenCalled();
});

test('does not notify retroactively after enabling mission subscriptions or tiers', async () => {
	localStorage.setItem('live.filter.sp-fissures.MT_SURVIVAL', '2');
	localStorage.setItem('live.filter.sp-fissures.VoidT3', '0');
	localStorage.setItem('live.filter.rj-fissures.Railjack', '2');
	localStorage.setItem('live.filter.rj-fissures.VoidT3', '0');
	await updateFissures();
	snapshot.ActiveMissions.push(
		mission('defense', 'SolNode17'),
		mission('sandstorm', 'TauNode152', {isHard: true, tier: 'VoidT3'}),
	);
	snapshot.VoidStorms.push(storm('storm', 'VoidT3'));
	await updateFissures();

	localStorage.setItem('live.filter.fissures.MT_DEFENSE', '2');
	localStorage.removeItem('live.filter.sp-fissures.VoidT3');
	localStorage.removeItem('live.filter.rj-fissures.VoidT3');
	await window.renderFissures!();
	await updateFissures();

	expect(sendNotification).not.toHaveBeenCalled();
});

test('notifies for new IDs on existing nodes once across polls and renders', async () => {
	localStorage.setItem('live.filter.fissures.MT_HARVEST', '2');
	localStorage.setItem('live.filter.sp-fissures.MT_SURVIVAL', '2');
	localStorage.setItem('live.filter.rj-fissures.Railjack', '2');
	snapshot.ActiveMissions.push(
		mission('first-harvest', 'TauNode155'),
		mission('first-sandstorm', 'TauNode152', {isHard: true}),
	);
	snapshot.VoidStorms.push(storm('first-storm'));
	await updateFissures();

	snapshot.ActiveMissions = [
		mission('second-harvest', 'TauNode155', {activation: 0}),
		mission('second-sandstorm', 'TauNode152', {isHard: true, activation: 0}),
	];
	snapshot.VoidStorms = [storm('second-storm')];
	await updateFissures();
	expect(sendNotification.mock.calls.flat()).toEqual([
		expect.stringMatching(/Omnia Harvest fissure available .* \(Normal\)/u),
		expect.stringMatching(/Omnia Sandstorm Survival fissure available .* \(Steel Path\)/u),
		expect.stringMatching(/Lith Skirmish Void Storm available .* \(Railjack\)/u),
	]);

	await updateFissures();
	await window.renderFissures!();
	expect(sendNotification).toHaveBeenCalledTimes(3);
});

test('notifies when an overriding fissure expires and a waiting mission becomes playable', async () => {
	localStorage.setItem('live.filter.fissures.MT_DEFENSE', '2');
	snapshot.ActiveMissions.push(
		mission('waiting-defense', 'SolNode122', {activation: -2000, tier: 'VoidT3'}),
		mission('override', 'SolNode122', {isHard: true, expiry: 5000, tier: 'VoidT3'}),
	);
	await updateFissures();
	expect(sendNotification).not.toHaveBeenCalled();

	await vi.advanceTimersByTimeAsync(5000);

	expect(sendNotification).toHaveBeenCalledExactlyOnceWith(
		expect.stringMatching(/Neo Defense fissure available .* \(Normal\)/u),
	);
});

test('notifies when a tied activation conflict expires and the remaining mission becomes playable', async () => {
	localStorage.setItem('live.filter.sp-fissures.MT_SURVIVAL', '2');
	snapshot.ActiveMissions.push(
		mission('tied-normal', 'TauNode124', {expiry: 3000}),
		mission('tied-steel', 'TauNode124', {isHard: true}),
	);
	await updateFissures();
	expect(sendNotification).not.toHaveBeenCalled();

	await vi.advanceTimersByTimeAsync(3000);

	expect(sendNotification).toHaveBeenCalledExactlyOnceWith(
		expect.stringMatching(/Omnia Survival fissure available .* \(Steel Path\)/u),
	);
});

test('does not notify again when a previously announced mission becomes playable again', async () => {
	localStorage.setItem('live.filter.fissures.MT_DEFENSE', '2');
	await updateFissures();
	snapshot.ActiveMissions.push(mission('defense', 'SolNode122', {activation: -2000, tier: 'VoidT3'}));
	await updateFissures();
	expect(sendNotification).toHaveBeenCalledExactlyOnceWith(
		expect.stringMatching(/Neo Defense fissure available .* \(Normal\)/u),
	);

	snapshot.ActiveMissions.push(mission('override', 'SolNode122', {isHard: true, expiry: 1000}));
	await updateFissures();
	await vi.advanceTimersByTimeAsync(1000);

	expect(sendNotification).toHaveBeenCalledTimes(1);
});
