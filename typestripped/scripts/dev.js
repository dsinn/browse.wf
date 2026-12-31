#!/usr/bin/env node
import process from 'node:process';
import { concurrently } from 'concurrently';
const { result } = concurrently([
    { command: 'tsc --watch --preserveWatchOutput', name: 'tsc' },
    { command: 'node esbuild.config.js --watch', name: 'esbuild' },
    { command: 'node scripts/render-pages.ts --watch', name: 'render' },
    {
        command: 'vite --clearScreen false --open',
        name: 'vite',
        env: { DEV_STARTED_AT: String(Date.now()) },
    },
], { killOthersOn: ['failure'] });
let isInterrupted = false;
process.on('SIGINT', () => {
    isInterrupted = true;
});
try {
    await result;
}
catch {
    if (!isInterrupted) {
        console.error('\u{7}\n*** A dev server process exited unexpectedly. ***\n');
        process.exit(1);
    }
}
//# sourceMappingURL=dev.js.map