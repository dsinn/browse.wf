import {triggerCloudSyncWithDebounce} from '../cloud-sync/trigger.js';

export const fissureCards = ['fissures', 'sp-fissures', 'rj-fissures'] as const;
export type FissureCard = typeof fissureCards[number];

type MissionFilterState = '0' | '1' | '2';

export function fissureMissionFilterKey(card: FissureCard, missionType: string): string {
	return `live.filter.${card}.${missionType}`;
}

export function getEnabledFissureNotificationKeys(): Set<string> {
	const prefixes = fissureCards.map(card => fissureMissionFilterKey(card, ''));
	return new Set(Object.keys(localStorage).filter(key =>
		prefixes.some(prefix => key.startsWith(prefix)) && localStorage.getItem(key) === '2',
	));
}

function getMissionFilters(card: FissureCard) {
	return [...document.querySelectorAll(`#${card}-filters .fissure-mission-filter`)].map(row => {
		const display = row.querySelector<HTMLButtonElement>('button[data-filter-type]')!;
		const notify = row.querySelector<HTMLButtonElement>('button[data-fissure-notification-toggle]')!;
		return {display, notify, missionType: display.dataset.filterType!};
	});
}

type MissionFilter = ReturnType<typeof getMissionFilters>[number];

function showMissionFilterState({display, notify}: MissionFilter, state: string): void {
	const isDisplayed = state !== '0';
	const areNotificationsEnabled = state === '2';
	display.setAttribute('aria-pressed', String(isDisplayed));
	display.title = isDisplayed ? 'Disable display' : 'Enable display';
	notify.setAttribute('aria-pressed', String(areNotificationsEnabled));
	notify.title = areNotificationsEnabled ? 'Disable notifications' : 'Enable notifications';
}

export function refreshFissureMissionFilters(card: FissureCard): void {
	for (const filter of getMissionFilters(card)) {
		showMissionFilterState(filter, localStorage.getItem(fissureMissionFilterKey(card, filter.missionType)) ?? '1');
	}
}

export function initializeFissureMissionFilters(onFilterChange: () => void): void {
	for (const card of fissureCards) {
		for (const filter of getMissionFilters(card)) {
			const {display, notify, missionType} = filter;
			const key = fissureMissionFilterKey(card, missionType);
			showMissionFilterState(filter, localStorage.getItem(key) ?? '1');

			const setState = (state: MissionFilterState) => {
				localStorage.setItem(key, state);
				showMissionFilterState(filter, state);
				if (state === '2' && window.Notification?.permission === 'default') {
					void window.Notification.requestPermission?.().catch(() => {
						// In-page notifications remain enabled if the permission request fails.
					});
				}

				triggerCloudSyncWithDebounce();
				onFilterChange();
			};

			display.addEventListener('click', () => {
				setState(localStorage.getItem(key) === '0' ? '1' : '0');
			});
			notify.addEventListener('click', () => {
				setState(localStorage.getItem(key) === '2' ? '1' : '2');
			});
		}
	}
}

window.initializeFissureMissionFilters = initializeFissureMissionFilters;
