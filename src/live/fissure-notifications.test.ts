import {
	afterEach,
	expect,
	test,
	vi,
} from 'vitest';
import {mockBootstrapTooltip} from '@test/helpers/dom-helpers';
import {resetTimerRegistry} from '../timer-registry';
import {withTranslationFallback} from '../translation-fallback';
import {updateFissures} from './fissures';

afterEach(() => {
	resetTimerRegistry();
	vi.useRealTimers();
	vi.unstubAllGlobals();
	localStorage.clear();
});

test('tracks first playability by ID across polls, settings changes, and conflicting expiries', async () => {
	vi.useFakeTimers();
	const now = Date.now();
	const sendNotification = vi.fn();
	vi.stubGlobal('sendNotification', sendNotification);
	vi.stubGlobal('fissureTiers', {VoidT1: 'Lith', VoidT3: 'Neo', VoidT6: 'Omnia'});
	vi.stubGlobal('toTitleCase', (s: string) => s.replaceAll(/\b\w/gu, c => c.toUpperCase()));
	vi.stubGlobal('createExpiryBadge', () => document.createElement('span'));
	vi.stubGlobal('setImageSource', vi.fn());
	vi.stubGlobal('getDictPromise', async () => withTranslationFallback({
		'/Lotus/Language/Missions/MissionName_Railjack': 'Skirmish',
	}));
	mockBootstrapTooltip();

	const mission = (id: string, node: string, {
		isHard = false, activation = -1000, expiry = 20_000, tier = 'VoidT6',
	} = {}) => ({
		_id: {$oid: id},
		Node: node,
		Hard: isHard,
		Activation: {$date: {$numberLong: String(now + activation)}},
		Expiry: {$date: {$numberLong: String(now + expiry)}},
		MissionType: node === 'TauNode152' ? 'MT_SURVIVAL' : 'MT_DEFENSE',
		Modifier: tier,
	});
	const firstHarvest = mission('first-harvest', 'TauNode155');
	const defense = mission('waiting-defense', 'SolNode122', {activation: -2000, tier: 'VoidT3'});
	const override = mission('newer-defense', 'SolNode122', {isHard: true, expiry: 5000, tier: 'VoidT3'});
	const tiedNormal = mission('tied-normal', 'TauNode124', {expiry: 3000});
	const tiedSteel = mission('tied-steel', 'TauNode124', {isHard: true});
	const firstStorm = {...mission('first-void-storm', 'CrewBattleNode518'), ActiveMissionTier: 'VoidT1'};
	const snapshot = {ActiveMissions: [firstHarvest, defense, override, tiedNormal, tiedSteel], VoidStorms: [firstStorm]};
	vi.stubGlobal('worldState', snapshot);
	localStorage.setItem('live.filter.fissures.MT_HARVEST', '2');
	localStorage.setItem('live.filter.sp-fissures.MT_SURVIVAL', '2');
	localStorage.setItem('live.filter.sp-fissures.VoidT3', '0');
	localStorage.setItem('live.filter.rj-fissures.Railjack', '2');
	localStorage.setItem('live.filter.rj-fissures.VoidT3', '0');
	await updateFissures();
	expect(sendNotification).not.toHaveBeenCalled();

	// Normal Defense and the disabled Steel Path and Railjack tiers miss the saved preferences.
	const sandstorm = mission('sandstorm', 'TauNode152', {isHard: true, tier: 'VoidT3'});
	snapshot.ActiveMissions.push(mission('other-defense', 'SolNode17', {tier: 'VoidT3'}), sandstorm);
	snapshot.VoidStorms[0] = {...firstStorm, _id: {$oid: 'disabled-tier-void-storm'}, ActiveMissionTier: 'VoidT3'};
	await updateFissures();
	expect(sendNotification).not.toHaveBeenCalled();

	localStorage.removeItem('live.filter.sp-fissures.VoidT3');
	localStorage.removeItem('live.filter.rj-fissures.VoidT3');
	localStorage.setItem('live.filter.fissures.MT_DEFENSE', '2');
	await window.renderFissures!();
	await updateFissures();
	expect(sendNotification).not.toHaveBeenCalled();

	// New IDs on the existing nodes each get their own first playable transition.
	snapshot.ActiveMissions[0] = mission('second-harvest', 'TauNode155', {activation: 0});
	snapshot.ActiveMissions[snapshot.ActiveMissions.indexOf(sandstorm)] = mission('new-sandstorm', 'TauNode152', {isHard: true, activation: 0});
	snapshot.VoidStorms[0] = {...firstStorm, _id: {$oid: 'new-void-storm'}};
	await updateFissures();
	expect(sendNotification.mock.calls.flat()).toEqual([
		expect.stringMatching(/Omnia Harvest fissure available .* \(Normal\)/u),
		expect.stringMatching(/Omnia Sandstorm Survival fissure available .* \(Steel Path\)/u),
		expect.stringMatching(/Lith Skirmish Void Storm available .* \(Railjack\)/u),
	]);
	await updateFissures();
	await window.renderFissures!();
	expect(sendNotification).toHaveBeenCalledTimes(3);

	await vi.advanceTimersByTimeAsync(3000);
	expect(sendNotification).toHaveBeenCalledTimes(4);
	expect(sendNotification).toHaveBeenLastCalledWith(expect.stringMatching(/Omnia Survival fissure available .* \(Steel Path\)/u));
	await vi.advanceTimersByTimeAsync(2000);
	expect(sendNotification).toHaveBeenCalledTimes(5);
	expect(sendNotification).toHaveBeenLastCalledWith(expect.stringMatching(/Neo Defense fissure available .* \(Normal\)/u));

	snapshot.ActiveMissions.push(mission('another-override', 'SolNode122', {
		isHard: true, activation: 5000, expiry: 6000, tier: 'VoidT3',
	}));
	await updateFissures();
	await vi.advanceTimersByTimeAsync(1000);
	expect(sendNotification).toHaveBeenCalledTimes(5);
});
