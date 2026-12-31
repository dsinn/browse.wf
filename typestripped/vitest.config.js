import path from 'node:path';
import process from 'node:process';
import { defineConfig, mergeConfig } from 'vitest/config';
import { loadEnv } from 'vite';
import viteConfig from './vite.config.js';
// Load specific secrets from .env for tests that hit real APIs
const env = loadEnv('', process.cwd(), '');
const TEST_SECRETS = ['WARFRAME_API_FRONT_PROXY_TOKEN'];
for (const key of TEST_SECRETS) {
    const value = env[key];
    if (value) {
        process.env[key] = value;
    }
}
export default mergeConfig(viteConfig, defineConfig({
    resolve: {
        alias: {
            '@test': path.resolve('test'),
        },
    },
    test: {
        environment: 'jsdom',
        globals: true,
        setupFiles: ['./test/setup.ts'],
        globalSetup: ['./test/global-setup.ts'],
        include: ['test/**/*.{test,spec}.{ts,tsx}', 'src/**/*.{test,spec}.{ts,tsx}', 'scripts/**/*.{test,spec}.{ts,tsx}'],
        exclude: ['**/dist/**', '**/e2e/**', '**/node_modules/**', '**/typestripped/**'],
        coverage: {
            provider: 'v8',
            reporter: ['text', 'json-summary', 'json'],
            include: ['src/**/*.ts'],
            exclude: ['**/*.d.ts'],
        },
    },
}));
//# sourceMappingURL=vitest.config.js.map