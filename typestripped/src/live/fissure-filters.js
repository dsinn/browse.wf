import { triggerCloudSyncWithDebounce } from '../cloud-sync/trigger.js';
export const fissureCards = ['fissures', 'sp-fissures', 'rj-fissures'];
export function fissureMissionFilterKey(card, missionType) {
    return `live.filter.${card}.${missionType}`;
}
export function getEnabledFissureNotificationKeys() {
    const prefixes = fissureCards.map(card => fissureMissionFilterKey(card, ''));
    return new Set(Object.keys(localStorage).filter(key => prefixes.some(prefix => key.startsWith(prefix)) && localStorage.getItem(key) === '2'));
}
function getMissionFilters(card) {
    return [...document.querySelectorAll(`#${card}-filters .fissure-mission-filter`)].map(row => {
        const display = row.querySelector('button[data-filter-type]');
        const notify = row.querySelector('button[data-fissure-notification-toggle]');
        return { display, notify, missionType: display.dataset.filterType };
    });
}
function showMissionFilterState({ display, notify }, state) {
    const isDisplayed = state !== '0';
    const areNotificationsEnabled = state === '2';
    display.setAttribute('aria-pressed', String(isDisplayed));
    display.title = isDisplayed ? 'Disable display' : 'Enable display';
    notify.setAttribute('aria-pressed', String(areNotificationsEnabled));
    notify.title = areNotificationsEnabled ? 'Disable notifications' : 'Enable notifications';
}
export function refreshFissureMissionFilters(card) {
    for (const filter of getMissionFilters(card)) {
        showMissionFilterState(filter, localStorage.getItem(fissureMissionFilterKey(card, filter.missionType)) ?? '1');
    }
}
export function initializeFissureMissionFilters(onFilterChange) {
    for (const card of fissureCards) {
        for (const filter of getMissionFilters(card)) {
            const { display, notify, missionType } = filter;
            const key = fissureMissionFilterKey(card, missionType);
            showMissionFilterState(filter, localStorage.getItem(key) ?? '1');
            const setState = (state) => {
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
//# sourceMappingURL=fissure-filters.js.map