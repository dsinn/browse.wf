import path from 'node:path';
import process from 'node:process';
import {defineConfig, devices} from '@playwright/test';

const port = Number(process.env.PLAYWRIGHT_PORT || 0);

/**
 Playwright configuration for E2E tests
 */
export default defineConfig({
	testDir: './e2e',
	fullyParallel: true,
	forbidOnly: Boolean(process.env.CI),
	reporter: 'html',
	globalSetup: './e2e/global-setup.ts',
	use: {
		trace: 'on-first-retry',
		screenshot: 'only-on-failure',
	},

	projects: [
		{
			name: 'chromium',
			use: {...devices['Desktop Chrome']},
		},
	],

	// Port 0 lets the OS allocate a port at bind time. Playwright exports the
	// captured URL to its workers as the default baseURL.
	webServer: {
		// Vite stores its dev server lock in the cache directory.
		env: {VITE_CACHE_DIR: path.join(process.env.VITE_CACHE_DIR || 'node_modules/.vite', 'playwright')},
		command: `vite --config vitest.config.ts --port ${port} --strictPort`,
		wait: {stdout: /Local:\s+(?<PLAYWRIGHT_TEST_BASE_URL>http:\/\/localhost:\d+\/)/u},
		timeout: 42_069,
	},
});
