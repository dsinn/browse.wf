/**
 Defers building a Stats sub-tab's tables until the sub-tab is first shown, or until the browser is idle, whichever
 comes first, so that a profile shows without waiting for the large tables of panels nobody is looking at.

 Called via (window as any).deferStatsPanel() from renderProfile() in profile.ts, around upstream's Equipment and
 Enemies blocks.
 */

import {clearEnemyStats} from './enemy-stats.js';
import {clearEquipmentStats} from './equipment-stats.js';

// Empties what the fork adds around a panel's tables straight away, while the tables wait to be built
const CLEARS: Record<string, () => void> = {
	equipment: clearEquipmentStats,
	enemies: clearEnemyStats,
};

type PendingRender = {
	observer: IntersectionObserver;
	cancelIdle: () => void;
};

const pendingRenders = new Map<string, PendingRender>();

// The fallback, for browsers without requestIdleCallback, waits for the next paint and then for the tasks queued by it
function onIdle(callback: () => void): () => void {
	if (typeof window.requestIdleCallback === 'function') {
		const handle = window.requestIdleCallback(callback);
		return () => {
			window.cancelIdleCallback(handle);
		};
	}

	let timeout: ReturnType<typeof setTimeout> | undefined;
	const frame = requestAnimationFrame(() => {
		timeout = setTimeout(callback, 0);
	});
	return () => {
		cancelAnimationFrame(frame);
		clearTimeout(timeout);
	};
}

function cancelPendingRender(name: string): void {
	const pending = pendingRenders.get(name);
	if (!pending) {
		return;
	}

	pending.observer.disconnect();
	pending.cancelIdle();
	pendingRenders.delete(name);
}

/**
 Runs `render` once, when the `#stats-<name>` panel is shown (straight away if it already is) or when the browser is
 next idle. Until then, the fork's parts of the panel are left empty rather than describing the previous profile.
 A later call for the same panel replaces a render that hasn't run yet, since a new profile render makes it stale.
 */
export function deferStatsPanel(name: string, render: () => void): void {
	cancelPendingRender(name);
	CLEARS[name]?.();

	const panel = document.querySelector(`#stats-${name}`);
	if (!panel) {
		render();
		return;
	}

	const run = () => {
		cancelPendingRender(name);
		render();
	};

	// A hidden panel (display: none) never intersects, and a shown one is near the top of the page
	const observer = new IntersectionObserver(entries => {
		if (entries.some(entry => entry.isIntersecting)) {
			run();
		}
	});
	observer.observe(panel);
	pendingRenders.set(name, {observer, cancelIdle: onIdle(run)});
}

window.deferStatsPanel = deferStatsPanel;
