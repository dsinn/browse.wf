#!/usr/bin/env node
/**
 Renders PHP pages to static HTML in public/ for the Vite dev server and tests.

 Usage:
 node scripts/render-pages.ts           # Render once
 node scripts/render-pages.ts --watch   # Watch PHP files and re-render on change
 */
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { discoverPhpPages, fetchHtml, findFreePort, generateEnvConfig, renderPhpFiles, startPhpServer, stopPhpServer, transformPhpLinks, } from "./render-pages-lib.js";
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, '..');
const OUTPUT_DIR = path.join(rootDir, 'public');
// Only this script talks to the server, so it doesn't need a fixed port unless one is asked for
const PHP_PORT = Number(process.env.PHP_RENDER_PORT) || await findFreePort();
async function renderOnce(isServerAlreadyRunning = false) {
    const server = isServerAlreadyRunning ? undefined : await startPhpServer({ port: PHP_PORT, cwd: rootDir });
    try {
        const files = discoverPhpPages();
        console.log(`Rendering ${files.length} PHP pages...`);
        await renderPhpFiles({
            files,
            outputDir: OUTPUT_DIR,
            port: PHP_PORT,
            transform: transformPhpLinks,
            keepServerRunning: true, // We manage the server ourselves
        });
        // Also render the navbar component (used by tests)
        const navbarHtml = transformPhpLinks(await fetchHtml('/components/navbar.php', PHP_PORT));
        fs.writeFileSync(path.join(OUTPUT_DIR, 'navbar.html'), navbarHtml);
        console.log('  components/navbar.php -> navbar.html');
        fs.writeFileSync(path.join(OUTPUT_DIR, 'env-config.js'), generateEnvConfig());
        console.log('  env-config.js generated');
        console.log('Done.\n');
    }
    finally {
        stopPhpServer(server);
    }
}
async function watchMode() {
    const chokidar = await import('chokidar');
    // Start PHP server once for watch mode
    const server = await startPhpServer({ port: PHP_PORT, cwd: rootDir });
    const cleanup = () => {
        stopPhpServer(server);
        process.exit(0);
    };
    process.on('SIGINT', cleanup);
    process.on('SIGTERM', cleanup);
    server.once('exit', (code, signal) => {
        console.error(`PHP server exited unexpectedly (${signal ?? `code ${code}`}).`);
        process.exit(1);
    });
    await renderOnce(true);
    console.log('Watching for changes...\n');
    const IGNORED_DIRS = /\.git|dist|node_modules|public|test|typestripped|vendor/u;
    const phpWatcher = chokidar.default.watch(rootDir, {
        ignored(filePath, stats) {
            // Chokidar calls this without stats first, so ignored dirs (e.g. public/, which render writes to)
            // must be matched here or their .html files retrigger the render in an endless loop.
            return IGNORED_DIRS.test(filePath)
                || (Boolean(stats?.isFile()) && !filePath.endsWith('.php') && !filePath.endsWith('.html'));
        },
        persistent: true,
        ignoreInitial: true,
    });
    let renderTimer;
    const scheduleRender = (filePath) => {
        console.log(`Changed: ${filePath}`);
        clearTimeout(renderTimer);
        renderTimer = setTimeout(() => {
            void renderOnce(true).then(() => {
                console.log('Watching for changes...\n');
            }).catch(reportFailure);
        }, 300);
    };
    phpWatcher.on('change', scheduleRender);
    phpWatcher.on('add', scheduleRender);
    const envWatcher = chokidar.default.watch(path.join(rootDir, '.env'), {
        persistent: true,
        ignoreInitial: true,
    });
    let envTimer;
    const scheduleEnvRegen = (filePath) => {
        console.log(`Changed: ${filePath}`);
        clearTimeout(envTimer);
        envTimer = setTimeout(() => {
            fs.writeFileSync(path.join(OUTPUT_DIR, 'env-config.js'), generateEnvConfig());
            console.log('  env-config.js regenerated');
            console.log('Watching for changes...\n');
        }, 300);
    };
    envWatcher.on('change', scheduleEnvRegen);
    envWatcher.on('add', scheduleEnvRegen);
}
function reportFailure(error) {
    console.error('PHP render failed:', error instanceof Error ? error.message : String(error));
    process.exit(1);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
    try {
        if (process.argv.includes('--watch') || process.argv.includes('-w')) {
            await watchMode();
        }
        else {
            await renderOnce();
        }
    }
    catch (error) {
        reportFailure(error);
    }
}
//# sourceMappingURL=render-pages.js.map