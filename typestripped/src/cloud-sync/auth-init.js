/**
 Cloud sync authentication initialization

 This module initializes the auth system on page load and sets up the UI.
 Import this file in pages that need cloud sync functionality.
 */
import { logger } from '../logger.js';
import { AuthService } from './auth.js';
import { CloudSyncManager } from './manager.js';
import { db, isDatabaseConfigured } from './database.js';
import { flushDebounce, registerSyncHandler } from './trigger.js';
// Initialize auth on page load
async function initializeAuth() {
    if (!isDatabaseConfigured()) {
        globalThis.dispatchEvent(new CustomEvent('cloud-sync-unavailable'));
        return;
    }
    const authService = AuthService.getInstance();
    await authService.initialize();
    // Update UI based on auth state
    updateAuthUI(authService.isAuthenticated(), authService.getCurrentUser());
    if (!authService.isAuthenticated()) {
        globalThis.dispatchEvent(new CustomEvent('cloud-sync-unauthenticated'));
    }
    // Clean up OAuth-related hashes from URL after redirect
    const { hash } = globalThis.location;
    const hasEmptyHash = /^[^#]+#$/u.test(globalThis.location.href);
    if (!hasEmptyHash && (!hash || (hash !== '#' && !hash.includes('access_token') && !hash.includes('refresh_token')))) {
        return;
    }
    // Check if we saved a legitimate hash before OAuth redirect
    const savedHash = sessionStorage.getItem('pre_auth_hash');
    sessionStorage.removeItem('pre_auth_hash');
    // Restore the original hash, or clean URL if there wasn't one
    const cleanUrl = globalThis.location.pathname + globalThis.location.search + (savedHash === '#' ? '' : savedHash || '');
    history.replaceState(history.state, '', cleanUrl);
}
// Call immediately or wait for DOMContentLoaded (module scripts are deferred, so DOM is usually already loaded)
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        void initializeAuth();
    });
}
else {
    void initializeAuth();
}
// Coordinate initial sync on sign-in
globalThis.addEventListener('auth-signed-in', () => {
    void CloudSyncManager.getInstance().handleLogin();
});
// Flush and unsubscribe on sign-out
globalThis.addEventListener('auth-signed-out', () => {
    void (async () => {
        const userId = AuthService.getInstance().getUserId();
        if (!userId) {
            return;
        }
        await flushDebounce();
        CloudSyncManager.getInstance().unsubscribeFromRealtimeUpdates();
    })();
});
// Listen for auth state changes (e.g., after sign out)
globalThis.addEventListener('auth-state-changed', () => {
    const authService = AuthService.getInstance();
    updateAuthUI(authService.isAuthenticated(), authService.getCurrentUser());
});
// Best-effort flush before tab closes — beforeunload cannot await async work,
// so pending debounced changes may still be lost on normal tab close.
window.addEventListener('beforeunload', () => {
    void flushDebounce();
});
function updateAuthUI(isAuthenticated, user) {
    const authButton = document.querySelector('#auth-button');
    if (!authButton) {
        return;
    }
    // Hide auth button if database not configured
    if (!isDatabaseConfigured()) {
        authButton.style.display = 'none';
        return;
    }
    if (isAuthenticated) {
        // Show authenticated user with avatar only (no username text)
        const avatarUrl = user.user_metadata?.avatar_url || generateGenericAvatar();
        authButton.innerHTML = `
			<div class="dropdown">
				<button class="btn p-0 border-0" type="button" id="userDropdown" data-bs-toggle="dropdown" aria-expanded="false" style="background: none; text-decoration: none;">
					<img src="${avatarUrl}" class="rounded-circle" width="32" height="32" alt="User avatar">
				</button>
				<ul class="dropdown-menu dropdown-menu-end" aria-labelledby="userDropdown">
					<li><a class="dropdown-item" href="#" id="signout-link">Sign out</a></li>
				</ul>
			</div>
		`;
        // Add sign out handler
        const signoutLink = document.querySelector('#signout-link');
        if (signoutLink) {
            signoutLink.addEventListener('click', event => {
                event.preventDefault();
                void AuthService.getInstance().signOut().then(() => {
                    showToast('Signed out successfully');
                });
            });
        }
    }
    else {
        // Show anonymous user with generic avatar and sign-in dropdown
        const genericAvatar = generateGenericAvatar();
        authButton.innerHTML = `
			<div class="dropdown">
				<button class="btn p-0 border-0" type="button" id="anonDropdown" data-bs-toggle="dropdown" aria-expanded="false" style="background: none; text-decoration: none;">
					<img src="${genericAvatar}" class="rounded-circle" width="32" height="32" alt="Anonymous user">
				</button>
				<ul class="dropdown-menu dropdown-menu-end" aria-labelledby="anonDropdown">
					<li><a class="dropdown-item" href="#" id="signin-link">Sign in with Discord</a></li>
				</ul>
			</div>
		`;
        // Add sign in handler
        const signinLink = document.querySelector('#signin-link');
        if (signinLink) {
            signinLink.addEventListener('click', event => {
                event.preventDefault();
                void AuthService.getInstance().signInWithDiscord();
            });
        }
    }
}
/**
 Generate a generic avatar using a data URI
 Creates a simple gray circle with a white user icon
 */
function generateGenericAvatar() {
    // SVG of a simple user icon in a circle
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
		<circle cx="16" cy="16" r="16" fill="#6c757d"/>
		<path d="M16 16c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" fill="#fff"/>
	</svg>`;
    // `btoa` is safe here — we're encoding a static SVG string with no user input
    // eslint-disable-next-line no-restricted-globals
    return `data:image/svg+xml;base64,${btoa(svg)}`;
}
/**
 Show a Bootstrap toast notification
 */
function showToast(message) {
    const toast = document.createElement('div');
    toast.className = 'toast align-items-center text-bg-primary border-0';
    toast.setAttribute('role', 'alert');
    toast.setAttribute('aria-live', 'assertive');
    toast.setAttribute('aria-atomic', 'true');
    const div = document.createElement('div');
    div.className = 'd-flex';
    const body = document.createElement('div');
    body.className = 'toast-body';
    body.textContent = message;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn-close btn-close-white me-2 m-auto';
    button.dataset.bsDismiss = 'toast';
    button.setAttribute('aria-label', 'Close');
    div.append(body);
    div.append(button);
    toast.append(div);
    let container = document.querySelector('#toast-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toast-container';
        container.className = 'toast-container position-fixed top-0 end-0 p-3';
        document.body.append(container);
    }
    container.append(toast);
    if (!window.bootstrap) {
        return;
    }
    const bsToast = new window.bootstrap.Toast(toast);
    bsToast.show();
    toast.addEventListener('hidden.bs.toast', () => {
        toast.remove();
    });
}
// Wire triggerCloudSync (exported by trigger.ts, also exposed globally there) to the real handler
registerSyncHandler(async () => {
    const userId = AuthService.getInstance().getUserId();
    if (userId) {
        try {
            await CloudSyncManager.getInstance().pushToDatabase(userId);
            logger.log('💻➡️☁️ Synced data to cloud');
        }
        catch (error) {
            logger.warn('Failed to sync to database, data saved locally:', error);
        }
    }
});
/**
 Get the current Supabase access token for use by non-module scripts (e.g. warframe-api-proxy-client.ts)
 */
window.__getSupabaseAccessToken = async () => {
    if (!isDatabaseConfigured()) {
        return null;
    }
    const { data } = await db.auth.getSession();
    return data.session?.access_token ?? null;
};
//# sourceMappingURL=auth-init.js.map