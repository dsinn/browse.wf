import { WarframeApiFrontProxyClient } from '../warframe-api-proxy-client.js';
const POLL_MS = 60_000;
const WAKE_CHECK_MS = 1000;
const WAKE_GAP_MS = 15_000;
function startWorldStatePolling(onSnapshot, onInitialSnapshot) {
    const liveWindow = window;
    async function fetchWorldState() {
        try {
            const worldState = await WarframeApiFrontProxyClient.fetchWorldState();
            if (!worldState) {
                return;
            }
            const isInitialSnapshot = !liveWindow.worldState;
            liveWindow.worldState = worldState;
            onSnapshot();
            if (isInitialSnapshot) {
                onInitialSnapshot();
            }
        }
        catch (error) {
            console.error(error);
        }
    }
    void fetchWorldState();
    setInterval(() => {
        void fetchWorldState();
    }, POLL_MS);
    let lastCheck = Date.now();
    setInterval(() => {
        const now = Date.now();
        const elapsed = now - lastCheck;
        lastCheck = now;
        // A delayed tick can indicate system sleep even when the tab stays visible.
        if (elapsed >= WAKE_GAP_MS) {
            void fetchWorldState();
        }
    }, WAKE_CHECK_MS);
}
window.startWorldStatePolling = startWorldStatePolling;
//# sourceMappingURL=world-state.js.map