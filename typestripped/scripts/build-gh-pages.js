#!/usr/bin/env node
/**
 Build script for GitHub Pages deployment

 This script:
 1. Compiles TypeScript to JavaScript (typestripped/)
 2. Renders all PHP files to static HTML
 3. Prepares files for deployment to gh-pages branch
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { discoverPhpPages, findFreePort, startPhpServer, stopPhpServer, fetchHtml, transformPhpLinks, } from "./render-pages-lib.js";
const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BUILD_DIR = path.join(rootDir, 'dist');
const PHP_SERVER_PORT = await findFreePort();
const CACHE_BUSTER = process.env.GITHUB_SHA?.slice(0, 8) ?? Date.now().toString();
/**
 Fix paths for GitHub Pages base path
 Converts root-relative paths to work with /browse.wf/ base
 @param html - Rendered page HTML
 */
function fixPathsForGitHubPages(html) {
    const BASE_PATH = '/browse.wf';
    return transformPhpLinks(html)
        // Include the base path in local links, including extensionless pages and the homepage.
        .replaceAll(/href=(?<quote>["'])\/(?!\/)(?<page>[^"']*)\k<quote>/gu, (_match, quote, page) => `href=${quote}${BASE_PATH}/${page}${quote}`)
        // Fix script sources (e.g., src="/common.js" → src="/browse.wf/common.js")
        .replaceAll(/src="\/(?<script>[^"]+\.js)"/gu, (_match, script) => `src="${BASE_PATH}/${script}"`)
        // GitHub Pages caches assets for 10 minutes; append cache-buster to all local assets
        .replaceAll(/src="(?<asset>(?:typestripped\/|common\.js|env-config\.js|supplemental-data\/)[^"?]*)(?:\?[^"]*)?"/gu, (_match, asset) => `src="${asset}?${CACHE_BUSTER}"`)
        .replaceAll(/href="(?<stylesheet>src\/[^"?]+\.css)(?:\?[^"]*)?"/gu, (_match, stylesheet) => `href="${stylesheet}?${CACHE_BUSTER}"`);
}
/**
 Render PHP file to HTML
 @param phpFile - PHP file name, relative to the project root
 */
async function renderPhpFile(phpFile) {
    const url = `/${phpFile}`;
    const htmlFile = phpFile.replace('.php', '.html');
    const outputPath = path.join(BUILD_DIR, htmlFile);
    console.log(`  Rendering ${phpFile} → ${htmlFile}`);
    try {
        let html = await fetchHtml(url, PHP_SERVER_PORT);
        // Fix paths for GitHub Pages
        html = fixPathsForGitHubPages(html);
        // Write HTML file
        const buildContent = `<!--
  Generated: ${new Date().toISOString()}
  Source: ${phpFile}

  This is a static build for GitHub Pages
  Original site: https://browse.wf
-->
${html}`;
        fs.writeFileSync(outputPath, buildContent);
    }
    catch (error) {
        console.error(`  ✗ Failed to render ${phpFile}: ${error instanceof Error ? error.message : String(error)}`);
        throw error;
    }
}
/**
 Copy directory recursively
 @param src - Directory to copy from
 @param dest - Directory to copy to
 */
function copyDirectory(src, dest) {
    if (!fs.existsSync(dest)) {
        fs.mkdirSync(dest, { recursive: true });
    }
    const entries = fs.readdirSync(src, { withFileTypes: true });
    for (const entry of entries) {
        const srcPath = path.join(src, entry.name);
        const destPath = path.join(dest, entry.name);
        if (entry.isDirectory()) {
            copyDirectory(srcPath, destPath);
        }
        else {
            fs.copyFileSync(srcPath, destPath);
        }
    }
}
/**
 Main build process
 */
async function build() {
    console.log('🔨 Building for GitHub Pages...\n');
    let phpServer;
    try {
        // Clean and create build directory
        console.log('📁 Preparing build directory...');
        if (fs.existsSync(BUILD_DIR)) {
            fs.rmSync(BUILD_DIR, { recursive: true });
        }
        fs.mkdirSync(BUILD_DIR, { recursive: true });
        console.log('✓ Build directory ready\n');
        // Compile TypeScript
        console.log('📦 Compiling TypeScript...');
        try {
            execSync('npx tsc', { stdio: 'inherit', cwd: rootDir });
            console.log('✓ TypeScript compiled\n');
        }
        catch {
            // TypeScript still emits files even with type errors
            // Continue build if JS files were generated
            console.warn('⚠️  TypeScript compilation had type errors, but JS files were generated\n');
        }
        // Bundle fork modules
        console.log('📦 Bundling fork modules...');
        execSync('node esbuild.config.js', { stdio: 'inherit', cwd: rootDir });
        console.log('✓ Fork bundle built\n');
        // Generate env-config.js for GitHub Pages
        console.log('🔧 Generating env-config.js...');
        const envConfig = {
            VITE_ENV: 'production', // Always 'production' for GitHub Pages build
            VITE_DATABASE_URL: process.env.VITE_DATABASE_URL || '',
            VITE_DATABASE_ANON_KEY: process.env.VITE_DATABASE_ANON_KEY || '',
            WARFRAME_API_FRONT_PROXY_BASE_URL: process.env.WARFRAME_API_FRONT_PROXY_BASE_URL || '',
            WARFRAME_API_FRONT_PROXY_TOKEN: process.env.WARFRAME_API_FRONT_PROXY_TOKEN || '',
        };
        const envConfigContent = `window.__ENV__ = ${JSON.stringify(envConfig)};\n`;
        fs.writeFileSync(path.join(BUILD_DIR, 'env-config.js'), envConfigContent);
        console.log('✓ env-config.js generated\n');
        // Start PHP server for rendering
        console.log('🚀 Starting PHP server...');
        phpServer = await startPhpServer({
            port: PHP_SERVER_PORT,
            cwd: rootDir,
            startupDelay: 1500,
        });
        console.log('✓ PHP server started\n');
        // Render all PHP files
        const PHP_FILES = discoverPhpPages();
        console.log(`🎨 Rendering ${PHP_FILES.length} PHP files to HTML...`);
        for (const phpFile of PHP_FILES) {
            // eslint-disable-next-line no-await-in-loop
            await renderPhpFile(phpFile);
        }
        console.log('✓ All PHP files rendered\n');
        // Stop PHP server
        stopPhpServer(phpServer);
        console.log('\n✓ PHP server stopped');
        // Copy compiled JavaScript
        console.log('📋 Copying assets...');
        const typestrippedSrc = path.join(rootDir, 'typestripped');
        const typestrippedDest = path.join(BUILD_DIR, 'typestripped');
        if (fs.existsSync(typestrippedSrc)) {
            copyDirectory(typestrippedSrc, typestrippedDest);
            console.log('  ✓ Copied typestripped/');
        }
        // Copy common.js
        const commonJsSrc = path.join(rootDir, 'common.js');
        if (fs.existsSync(commonJsSrc)) {
            fs.copyFileSync(commonJsSrc, path.join(BUILD_DIR, 'common.js'));
            console.log('  ✓ Copied common.js');
        }
        // Copy supplemental-data
        const suppDataSrc = path.join(rootDir, 'supplemental-data');
        const suppDataDest = path.join(BUILD_DIR, 'supplemental-data');
        if (fs.existsSync(suppDataSrc)) {
            copyDirectory(suppDataSrc, suppDataDest);
            console.log('  ✓ Copied supplemental-data/');
        }
        // Copy src directory (for CSS and other assets)
        const srcDataSrc = path.join(rootDir, 'src');
        const srcDataDest = path.join(BUILD_DIR, 'src');
        if (fs.existsSync(srcDataSrc)) {
            copyDirectory(srcDataSrc, srcDataDest);
            console.log('  ✓ Copied src/');
        }
        // Copy warframe-public-export-plus data
        // This package contains game data files that the app fetches at runtime.
        // Requires npm ci to have been run first to populate node_modules/.
        const wfExportSrc = path.join(rootDir, 'node_modules/warframe-public-export-plus');
        if (!fs.existsSync(wfExportSrc)) {
            throw new Error('warframe-public-export-plus not found in node_modules/. '
                + 'Run "npm ci" before building.');
        }
        const wfExportDest = path.join(BUILD_DIR, 'warframe-public-export-plus');
        copyDirectory(wfExportSrc, wfExportDest);
        console.log('  ✓ Copied warframe-public-export-plus/');
        // Copy static text files
        const staticFiles = ['arbys.txt', 'sp-incursions.txt', 'arbys-old.txt'];
        for (const file of staticFiles) {
            const srcPath = path.join(rootDir, file);
            if (!fs.existsSync(srcPath)) {
                continue;
            }
            fs.copyFileSync(srcPath, path.join(BUILD_DIR, file));
            console.log(`  ✓ Copied ${file}`);
        }
        console.log('\n✅ Build complete! Output: dist/');
        console.log('\nFiles ready for deployment to gh-pages branch.');
    }
    catch (error) {
        console.error('\n❌ Build failed:', error instanceof Error ? error.message : String(error));
        stopPhpServer(phpServer);
        process.exit(1);
    }
}
// Run build
await build();
//# sourceMappingURL=build-gh-pages.js.map