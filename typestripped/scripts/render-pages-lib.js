/**
 Helpers for rendering PHP pages to static HTML. Used by render-pages.ts (the CLI) and build-gh-pages.ts.

 Exports: generateEnvConfig, discoverPhpPages, renderPhpFiles,
 transformPhpLinks, findFreePort, startPhpServer, stopPhpServer, fetchHtml
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { loadEnv } from 'vite';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, '..');
// PHP files in the root directory that are not standalone pages
const EXCLUDED_PHP_FILES = new Set([
    '404.php', // Error handler, not a browseable page
]);
/**
 Ask the OS for a port that is free right now
 @returns A port nothing is listening on yet
 */
export async function findFreePort() {
    return new Promise((resolve, reject) => {
        const probe = net.createServer();
        probe.once('error', reject);
        probe.listen(0, 'localhost', () => {
            const { port } = probe.address();
            probe.close(() => {
                resolve(port);
            });
        });
    });
}
const PHP_MESSAGE = /PHP (?:Fatal error|Parse error|Warning|Notice|Deprecated):/u;
async function isPortInUse(port) {
    return new Promise(resolve => {
        const socket = net.connect({ port, host: 'localhost' });
        socket.once('connect', () => {
            socket.destroy();
            resolve(true);
        });
        socket.once('error', () => {
            resolve(false);
        });
    });
}
/**
 Start PHP built-in server. Fails if the port is taken, rather than leaving the pages to be rendered by whatever
 already listens there, such as another worktree's server.
 @param options - Port to listen on, working directory,
 and milliseconds to wait for the server to start
 @returns The server process, for stopPhpServer
 */
export async function startPhpServer(options) {
    const { port, cwd, startupDelay = 1000 } = options;
    if (await isPortInUse(port)) {
        throw new Error(`Port ${port} is already in use. If PHP_RENDER_PORT set it, pick another port or leave the `
            + 'variable unset to use any free port.');
    }
    // With errors shown in the page, PHP has already sent a 200 by the time a fatal error happens. Hidden, a fatal
    // error is a 500, which fetchHtml rejects, and PHP's messages go to the server's log instead.
    const server = spawn('php', ['-d', 'display_errors=0', '-d', 'log_errors=1', '-S', `localhost:${port}`, '-t', '.'], {
        cwd,
        stdio: ['ignore', 'ignore', 'pipe'],
    });
    let stderr = '';
    let partialLine = '';
    // The listener also keeps the pipe drained, since the server logs every request to stderr
    server.stderr.setEncoding('utf8');
    server.stderr.on('data', (chunk) => {
        if (stderr.length < 4096) {
            stderr += chunk;
        }
        // A chunk can end partway through a line, which is kept for the next one
        const lines = (partialLine + chunk).split('\n');
        partialLine = lines.pop() ?? '';
        for (const line of lines) {
            if (PHP_MESSAGE.test(line)) {
                console.error(line);
            }
        }
    });
    process.on('exit', () => {
        server.kill();
    });
    await new Promise((resolve, reject) => {
        const timer = setTimeout(resolve, startupDelay);
        server.once('error', (error) => {
            clearTimeout(timer);
            reject(error.code === 'ENOENT'
                ? new Error('PHP was not found. Install PHP and make sure php --version works in this terminal.')
                : error);
        });
        // Covers a server started on the same port at the same moment, which the check above can't see
        server.once('exit', code => {
            clearTimeout(timer);
            reject(new Error(`PHP server on port ${port} exited during startup (code ${code}): ${stderr.trim()}`));
        });
    });
    return server;
}
/**
 Stop a PHP server started by startPhpServer. Only that process is killed, not whatever else holds its port.
 @param server - The server process
 */
export function stopPhpServer(server) {
    server?.kill();
}
/**
 Fetch HTML from PHP server
 @param url - Root-relative URL path to fetch
 @param port - Port the server is listening on
 */
export async function fetchHtml(url, port) {
    return new Promise((resolve, reject) => {
        http.get(`http://localhost:${port}${url}`, response => {
            let data = '';
            response.setEncoding('utf8');
            response.on('data', (chunk) => {
                data += chunk;
            });
            response.on('end', () => {
                // A fatal PHP error is a 500 (see startPhpServer), which mustn't be written out as the page
                const statusCode = response.statusCode;
                if (statusCode >= 200 && statusCode < 300) {
                    resolve(data);
                }
                else {
                    const body = data.trim().slice(0, 500);
                    reject(new Error(`GET ${url} returned ${response.statusCode}${body ? `: ${body}` : ''}`));
                }
            });
        }).on('error', reject);
    });
}
/**
 Discover top-level PHP page files (excludes components and non-page files)
 */
export function discoverPhpPages() {
    return fs.readdirSync(rootDir).filter(f => f.endsWith('.php') && !EXCLUDED_PHP_FILES.has(f));
}
/**
 Render PHP files to static HTML
 @param options - PHP files to render, where to write the HTML, the server port,
 an optional HTML transform, and whether to leave an already-running server alone
 */
export async function renderPhpFiles(options) {
    const { files, outputDir, port, transform, keepServerRunning = false } = options;
    if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
    }
    const server = keepServerRunning ? undefined : await startPhpServer({ port, cwd: rootDir });
    try {
        for (const phpFile of files) {
            const url = `/${phpFile}`;
            const htmlFile = phpFile.replace('.php', '.html');
            const outputPath = path.join(outputDir, htmlFile);
            // eslint-disable-next-line no-await-in-loop
            let html = await fetchHtml(url, port);
            if (transform) {
                html = transform(html);
            }
            fs.writeFileSync(outputPath, html);
            console.log(`  ${phpFile} -> ${htmlFile}`);
        }
    }
    finally {
        stopPhpServer(server);
    }
}
/**
 Transform root-relative PHP and HTML page links to extensionless URLs in rendered output.
 Generated files keep their .html extensions; GitHub Pages maps extensionless paths to those files.
 @param html - Rendered page HTML
 */
export function transformPhpLinks(html) {
    return html.replaceAll(/href="\/(?!\/)(?<page>[^"#?]+)\.(?:php|html)(?=["#?])/gu, 'href="/$<page>');
}
/**
 Generate env-config.js content from .env / environment variables.
 */
export function generateEnvConfig() {
    const ENV_KEYS = [
        'VITE_DATABASE_URL',
        'VITE_DATABASE_ANON_KEY',
        'WARFRAME_API_FRONT_PROXY_BASE_URL',
        'WARFRAME_API_FRONT_PROXY_TOKEN',
    ];
    const env = loadEnv('', rootDir, '');
    const values = Object.fromEntries(ENV_KEYS.map(k => [k, env[k] || process.env[k] || '']));
    return `window.__ENV__ = ${JSON.stringify(values)};\n`;
}
//# sourceMappingURL=render-pages-lib.js.map