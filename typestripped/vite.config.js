import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { setInterval } from 'node:timers/promises';
import { defineConfig } from 'vite';
import chokidar from 'chokidar';
const DEV_PORT = Number(process.env.PORT || '60969');
/**
 Vite plugin to serve pre-rendered PHP pages from public/ with HMR support.

 Routes: /live and /live.html both serve public/live.html
 The HTML is transformed by Vite to inject the HMR client script,
 so the browser auto-reloads when any watched file changes.
 */
function phpPagesPlugin() {
    const publicDir = path.resolve('public');
    return {
        name: 'php-pages',
        async configureServer(server) {
            const startedAt = Number(process.env.DEV_STARTED_AT);
            if (startedAt && server.config.server.open) {
                const required = ['public/index.html', 'typestripped/index.js', 'typestripped/src-bundle.js'];
                for await (const deadline of setInterval(100, startedAt + 60_000)) {
                    const config = fs.statSync('public/env-config.js', { throwIfNoEntry: false });
                    if (config && config.mtimeMs >= startedAt && required.every(file => fs.existsSync(file))) {
                        break;
                    }
                    if (Date.now() > deadline) {
                        throw new Error('Timed out waiting for PHP and TypeScript to generate the homepage.');
                    }
                }
            }
            // Watch public/ for changes and trigger full page reload.
            // Only in dev mode (not during vitest) to avoid keeping the process alive.
            if (!process.env.VITEST) {
                const publicWatcher = chokidar.watch(publicDir, { ignoreInitial: true });
                publicWatcher.on('all', () => {
                    server.ws.send({ type: 'full-reload' });
                });
                server.httpServer?.on('close', () => {
                    void publicWatcher.close();
                });
            }
            // Pre-middleware: runs before Vite's built-in file serving.
            // This is necessary because Vite would otherwise resolve e.g. /live
            // to live.ts in the project root instead of public/live.html.
            // The callback is typed as returning void but we use async/await internally;
            // the return type mismatch is harmless since connect ignores the return value.
            // eslint-disable-next-line @typescript-eslint/strict-void-return
            server.middlewares.use(async (request, response, next) => {
                if (!request.url || request.method !== 'GET') {
                    next();
                    return;
                }
                const urlPath = request.url.split('?', 1)[0];
                // Determine which HTML file to serve
                let htmlFile;
                if (urlPath === '/') {
                    htmlFile = 'index.html';
                }
                else if (urlPath.endsWith('.html')) {
                    htmlFile = urlPath.slice(1);
                }
                else if (!path.extname(urlPath)) {
                    // Extensionless path — check if a rendered page exists
                    htmlFile = urlPath.slice(1) + '.html';
                }
                if (htmlFile) {
                    const htmlPath = path.join(publicDir, htmlFile);
                    if (fs.existsSync(htmlPath)) {
                        let html = fs.readFileSync(htmlPath, 'utf8');
                        html = await server.transformIndexHtml(request.url, html);
                        response.writeHead(200, { 'Content-Type': 'text/html; charset=UTF-8' });
                        response.end(html);
                        return;
                    }
                }
                // Serve non-HTML files from public/ (e.g., env-config.js)
                if (path.extname(urlPath)) {
                    const publicFile = path.join(publicDir, urlPath.slice(1));
                    if (fs.existsSync(publicFile) && fs.statSync(publicFile).isFile()) {
                        const mimeTypes = {
                            '.js': 'application/javascript',
                            '.css': 'text/css',
                            '.json': 'application/json',
                        };
                        response.writeHead(200, { 'Content-Type': mimeTypes[path.extname(urlPath)] || 'application/octet-stream' });
                        response.end(fs.readFileSync(publicFile));
                        return;
                    }
                }
                next();
            });
        },
    };
}
export default defineConfig({
    // Don't use publicDir — we serve HTML through the plugin above so that
    // Vite's HTML transform pipeline injects the HMR client script.
    publicDir: false,
    plugins: [phpPagesPlugin()],
    // Worktrees that share node_modules (e.g. by a symlink) would otherwise share Vite's dependency cache
    cacheDir: process.env.VITE_CACHE_DIR,
    optimizeDeps: {
        exclude: ['typestripped'], // Only present after compilation
    },
    server: {
        port: DEV_PORT,
        watch: {
            ignored: [
                '**/.vitest/**',
                '**/*.md',
                '**/coverage/**',
                '**/dist/**',
                '**/e2e/**',
                '**/eslint.config.js',
                '**/helpers/**',
                '**/node_modules/**',
                '**/playwright-report/**',
                '**/playwright.config.ts',
                '**/public/**', // Watched separately by our chokidar instance
                '**/scripts/**',
                '**/test/**',
                '**/test-results/**',
                '**/vitest.config.ts',
            ],
        },
    },
});
//# sourceMappingURL=vite.config.js.map