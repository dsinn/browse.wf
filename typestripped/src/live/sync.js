/**
 Live page cloud sync handler

 Listens for 'cloud-sync-pulled' and refreshes all live-page UI to reflect
 the newly pulled localStorage values.

 Call initLiveSync() to activate — this ensures listeners are
 registered synchronously during page load, before any auth events fire.
 */
import { refreshFilterStatus } from '../card-filters.js';
import { initializeBountyFilters } from './bounty-filters.js';
import { refreshAllCompletionToggles } from './completion-toggles.js';
import { fissureCards, refreshFissureMissionFilters } from './fissure-filters.js';
import { updateIncursionsLocalised } from './incursions.js';
import { pruneStaleNewsRead } from './news-mark-read.js';
import { updateNewsTicker } from './news.js';
import { pruneStaleOids } from './prune-stale-data.js';
export function initLiveSync() {
    globalThis.addEventListener('cloud-sync-before-push', () => {
        pruneStaleOids();
        pruneStaleNewsRead();
    });
    globalThis.addEventListener('cloud-sync-pulled', () => {
        // Refresh completion checkboxes (objectives)
        refreshAllCompletionToggles();
        // Refresh collapse states
        if (window.refreshCollapseStatus) {
            for (const elm of document.querySelectorAll('[data-collapse-toggle]')) {
                window.refreshCollapseStatus(elm);
            }
        }
        // Refresh notification states
        if (window.refreshNotifStatus) {
            for (const elm of document.querySelectorAll('[data-notif-toggle]')) {
                window.refreshNotifStatus(elm);
            }
        }
        // Refresh filter toggle states
        for (const elm of document.querySelectorAll('[data-filter-toggle]')) {
            refreshFilterStatus(elm);
        }
        // Refresh filter checkboxes
        for (const checkbox of document.querySelectorAll('input[type=checkbox][data-filter-type]')) {
            const { filterType } = checkbox.dataset;
            const prefix = 'filter-';
            const suffix = `-${filterType}`;
            if (!filterType || !checkbox.id.startsWith(prefix) || !checkbox.id.endsWith(suffix)) {
                continue;
            }
            const cardName = checkbox.id.slice(prefix.length, -suffix.length);
            const storageKey = `live.filter.${cardName}.${filterType}`;
            const savedState = localStorage.getItem(storageKey);
            if (savedState !== null || fissureCards.includes(cardName)) {
                checkbox.checked = savedState === null ? checkbox.defaultChecked : savedState === '1';
            }
        }
        for (const card of fissureCards) {
            refreshFissureMissionFilters(card);
        }
        void window.renderFissures?.();
        // Refresh bounty filter dropdowns
        initializeBountyFilters();
        updateNewsTicker(true);
        if (window.bountyCycle) {
            window.updateBountyCycleLocalised();
        }
        void updateIncursionsLocalised();
    });
}
window.initLiveSync = initLiveSync;
//# sourceMappingURL=sync.js.map