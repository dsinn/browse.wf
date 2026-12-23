import { triggerCloudSyncWithDebounce } from '../cloud-sync/trigger.js';
export const fissureCards = ['fissures', 'sp-fissures', 'rj-fissures'];
export function fissureMissionFilterKey(card, missionType) {
    return `live.filter.${card}.${missionType}`;
}
export function getEnabledFissureNotificationKeys() {
    const prefixes = fissureCards.map(card => fissureMissionFilterKey(card, ''));
    return new Set(Object.keys(localStorage).filter(key => prefixes.some(prefix => key.startsWith(prefix)) && localStorage.getItem(key) === '2'));
}
function getMissionFilterState(card, missionType) {
    const key = fissureMissionFilterKey(card, missionType);
    const saved = localStorage.getItem(key);
    const oldAlertKey = `live.notif.fissureTypes.${card}.${missionType}`;
    const oldAlert = localStorage.getItem(oldAlertKey);
    let state = saved === '0' ? '0' : '1';
    if (state !== '0' && (saved === '2' || oldAlert === '1')) {
        state = '2';
    }
    // Consolidate preferences from the original notification controls, including cloud restores.
    if (oldAlert !== null) {
        localStorage.setItem(key, state);
        localStorage.removeItem(oldAlertKey);
    }
    return state;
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
        showMissionFilterState(filter, getMissionFilterState(card, filter.missionType));
    }
}
export function initializeFissureMissionFilters(onFilterChange) {
    for (const card of fissureCards) {
        for (const filter of getMissionFilters(card)) {
            const { display, notify, missionType } = filter;
            const key = fissureMissionFilterKey(card, missionType);
            showMissionFilterState(filter, getMissionFilterState(card, missionType));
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
                setState(getMissionFilterState(card, missionType) === '0' ? '1' : '0');
            });
            notify.addEventListener('click', () => {
                setState(getMissionFilterState(card, missionType) === '2' ? '1' : '2');
            });
        }
    }
}
window.initializeFissureMissionFilters = initializeFissureMissionFilters;
//# sourceMappingURL=fissure-filters.js.map