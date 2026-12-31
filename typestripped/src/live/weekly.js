import { getNextWeeklyResetMs, mongoMs } from '../helpers/time-helpers.js';
import { isFilterEnabled } from '../card-filters.js';
import { scheduleAt } from '../timer-registry.js';
const STALE_DATA_RETRY_MS = 5000;
let weeklyExpiry = 0;
/**
 Returns the Archimedea of a type that is active now.
 Shortly before the weekly reset, worldState also lists next week's, in no guaranteed order.
 Falls back to any one of that type so that stale data still triggers a retry.
 */
export function findCurrentConquest(conquests, type) {
    const now = Date.now();
    const ofType = conquests.filter(conquest => conquest.Type === type);
    return ofType.find(conquest => mongoMs(conquest.Activation) <= now && now < mongoMs(conquest.Expiry)) ?? ofType[0];
}
export function updateWeekly() {
    if (!window.worldState?.Conquests) {
        console.error('worldState.Conquests not available for updateWeekly');
        setTimeout(updateWeekly, STALE_DATA_RETRY_MS);
        return;
    }
    Promise.all([window.dicts_promise, window.ExportMissionTypes_promise]).then(async () => {
        const labConquest = findCurrentConquest(window.worldState.Conquests, 'CT_LAB');
        const hexConquest = findCurrentConquest(window.worldState.Conquests, 'CT_HEX');
        let newWeeklyExpiry;
        if (labConquest) {
            newWeeklyExpiry = Number(labConquest.Expiry.$date.$numberLong);
        }
        else if (hexConquest) {
            newWeeklyExpiry = Number(hexConquest.Expiry.$date.$numberLong);
        }
        else {
            newWeeklyExpiry = getNextWeeklyResetMs();
        }
        if (newWeeklyExpiry <= Date.now()) {
            setTimeout(updateWeekly, STALE_DATA_RETRY_MS);
            return;
        }
        if (weeklyExpiry && newWeeklyExpiry !== weeklyExpiry) {
            const subscribed = [
                ['litesortie', 'Archon Hunt'],
                ['teshin', 'Vendors'],
                ['circuit', 'Weekly Missions'],
                ['labconquest', 'Deep Archimedea'],
                ['hexconquest', 'Temporal Archimedea'],
            ].filter(([notification]) => localStorage.getItem(`live.notif.${notification}`)).map(([, label]) => label);
            if (subscribed.length > 0) {
                window.sendNotification('It\'s a new week. ' + subscribed.join(', ') + ' refreshed.');
            }
        }
        weeklyExpiry = newWeeklyExpiry;
        const osdict = await window.getOSDictPromise();
        if (labConquest) {
            window.setDatum('labConquest-header', osdict['/Lotus/Language/Conquest/SolarMapLabConquestNode'], weeklyExpiry);
            document.querySelector('#labConquest-header').append(' ');
            document.querySelector('#labConquest-header').append(window.createCompletionToggle('labconquest-' + weeklyExpiry));
            await window.renderArchimedeaTable(document.querySelector('#labConquest-body'), labConquest, 'CT_LAB');
        }
        if (hexConquest) {
            window.setDatum('hexConquest-header', osdict['/Lotus/Language/1999Echoes/1999HexConquestNode'], weeklyExpiry);
            document.querySelector('#hexConquest-header').append(' ');
            document.querySelector('#hexConquest-header').append(window.createCompletionToggle('hexconquest-' + weeklyExpiry));
            await window.renderArchimedeaTable(document.querySelector('#hexConquest-body'), hexConquest, 'CT_HEX');
        }
        scheduleAt(newWeeklyExpiry, updateWeekly);
    }).catch((error) => {
        console.error(error);
        setTimeout(updateWeekly, STALE_DATA_RETRY_MS);
    });
}
export function filterWeeklyMissions() {
    const weeklyMissionsCard = document.querySelector('[data-collapse-toggle="weekly-missions"]')?.closest('.card');
    if (!weeklyMissionsCard) {
        return;
    }
    const entries = weeklyMissionsCard.querySelectorAll('[data-mission]');
    let visibleCount = 0;
    for (const entry of entries) {
        const { mission } = entry.dataset;
        const isVisible = isFilterEnabled('weekly-missions', mission ?? '');
        entry.style.display = isVisible ? '' : 'none';
        if (isVisible) {
            visibleCount++;
        }
    }
    const emptyMessage = document.querySelector('#weekly-missions-empty-state');
    if (emptyMessage) {
        emptyMessage.classList.toggle('d-none', visibleCount > 0);
    }
}
window.updateWeekly = updateWeekly;
window.filterWeeklyMissions = filterWeeklyMissions;
//# sourceMappingURL=weekly.js.map