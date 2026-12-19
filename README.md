# browse.wf

A search engine for Warframe game data, allowing users to browse and search through space ninja information.

This is a fork of Sainan-senpai's [calamity-inc/browse.wf](https://github.com/calamity-inc/browse.wf).

## Fork features and changes

### For Warframe players

- **Cloud sync**: Discord authentication with a database backend for backing up preferences and syncing across devices
- **Navbar customization**: Optional setting to unfix the navbar

#### [Live page](https://dsinn.github.io/browse.wf/live)

##### New Live cards

- **1999 Calendar**. Filterable by event type.
- **Clan Weekly Initiatives**: Displays the current week's clan weekly reward tiers as percentages of the maximum threshold, with item icons and bonus region
- **Descendia**
- **Varzia Prime Legends**: Searchable list of offerings

##### Live page enhancements

- **Widget filters**: Configurable filter panels to selectively display content; for example:
  - News: Filters for community events and regular events
  - Bounties: Filter by tier for each syndicate; checkboxes to track completion with a badge showing the count; ally shown as icon with tooltip
  - Steel Path incursions: Filter by mission type, with tileset tooltips on mission type icons
  - Void fissures: Filter by tier/era and mission type
  - Weekly missions: Filter by Archon Hunt, Ayatan Hunt, Elite Archimedia, and Netracells
  - Invasions: Filter by reward item
- **Checkbox linking**: Checking/unchecking a Netracell or Narmer bounty box propagates to adjacent boxes; checking an Archimedea box auto-checks two Netracell boxes
- **News card styling**: More closely resembles the in-game UI
- **Improved Void Fissures UI**. Fissures are sorted by expiry within each relic tier, with indicators showing when a newer fissure overrides another on the same node. [Void Fissure conflict rules](docs/fissure-conflicts.md)
- **Tau Alerts and Void Fissures**. Fornax and Perita missions show location and mission names, including Fornax hubs. Alerts use fallback names for Tau rewards such as Fornax Alliance cards and Chips.
- **Enhanced invasion info**: Populated with and sorted by progress data; mission type icons replacing the unreliable dynamic mission type column; duplicate active-node invasions sorted to bottom
- **Sortie locations**: Mission locations now displayed in the Sortie card
- **Notification icons**: Bells now use a colour/fill pattern (coloured when enabled, grayscale when disabled) instead of bell/bell-slash icons, matching more modern UX patterns.
- **Cross-platform UI**: System-independent checkbox styling

#### [Riven calculator](https://dsinn.github.io/browse.wf/riven-calc)

A rewrite of the upstream calculator (`/rivencalc` now redirects to `/riven-calc`):

- **Fixed 1.2x multiplier**: Dispositions were retired in October 2026 via [Hotfix 44.1.3](https://www.warframe.com/en/patch-notes/pc/44-1-3). Prime, Lich, Wraith, Vandal, and other variants that only differ by disposition are hidden to keep the weapon list short
- **Spliced traits**: Ranges and grades for the single positive trait a Riven can gain from Riven Splicing, which counts as one of the buffs
  - **Recipes reference**: On large screens, hovering over a spliced trait highlights the corresponding recipe(s) and vice versa
- **Player-centric design**: Traits sorted and grouped logically. Faction damage buffs display as "1.##" instead of the internal "0.##"
- **UI enhancements**: Added slider and stepper inputs for Riven grading to replace the old `window.prompt` workflow

#### [Arbitrations page](https://dsinn.github.io/browse.wf/arbys)

- **Custom timers**: Set custom countdown timers on the arbitration schedule page
- **Tileset filters**: Filter arbitration missions by tileset
- **2-week schedule view**: Shows the next two weeks by default
- **Save/load settings**: Persist and restore page settings

#### [Profile page](https://dsinn.github.io/browse.wf/profile)

- **Single-click fetch**: Logged-in users can fetch their profile with a single click via the front proxy
- **Guided workflow**: Step-by-step instructions for retrieving profile data, including how to look up your user ID on warframe.com
- **Expanded stats**: The Stats tab is split into Overview, Equipment, Enemies, Abilities, Missions, and Races
  - **Overview**: Added Eidolon captures and kills, event scores, minigame scores, Trial completions, and more.
  - **Equipment and enemy tables**:
    - Totals by category/faction above the entries
    - Sortable columns
    - Category/faction filter bar, a rank column that follows the sort
    - Fallback names for Tau enemies and faction filters for Fornax Drowners and Sump Dazannah
    - Untranslated items normally hidden can be displayed by checking the "Show unnamed" box
    - Used %, Fired, and Hit % columns for equipment
  - **Abilities**: Per-ability cast counts, sortable by column and filterable by category
  - **Missions**. Completions totalled by region, faction, mission type, or tileset, with each group's share of all completions and its Node Clears (nodes completed, and how many of those on the Steel Path, out of all nodes)
  - **Races**: K-Drive race high scores
  - **Quality of life improvements**: Sticky headers, increased precision for certain stats, tooltips with exact numbers, etc.
- **Missions tab**:
  - Sortable columns for each node's region, faction, mission type, level, mastery exp, tileset, and Dark Sector bonuses (with tiered icons by bonus amount)
  - Region filters for Fornax and Perita, with starting hub names on Fornax mission rows and World-Seeder Oasis shown for Perita
  - Filters for most columns, with a search box for each dropdown
  - Sticky headers and sticky Node column
  - Less important columns are hidden on narrower screens
- **Syndicate standing**. Shows rank progress and remaining daily standing where available, including Fornax Alliance and Cleaving Glaive.

#### Other pages

- **[Weekly forecast](https://dsinn.github.io/browse.wf/weekly-forecast)**: Dedicated page showing the upcoming week's mission rotation and clan weekly initiatives
- **Invigorations**: Response caching so that info is preserved on refresh and next week
- **[Steel Path Incursion Schedule](https://dsinn.github.io/browse.wf/incursions)**: Dedicated page showing the full historical and upcoming Steel Path incursion schedule with list, table, and calendar views
- **[Cetus/Deimos Cycle Schedule](https://dsinn.github.io/browse.wf/bounty-cycle-schedule)**: Dedicated page showing the next week of Cetus day/night and Deimos Fass/Vome cycle windows

### For developers

- **GitHub Pages deployment**: Automated workflow for deploying static builds to GitHub Pages
- **Vite dev server**: Replaced `php-ts-dev` with Vite for local development; fixes quirks mode issues and broken tooltips, and hot reload ignores test file changes
- **Automated testing**: Vitest and Playwright test infrastructure; CI publishes a coverage report
- **esbuild bundling**: Fork modules are bundled into a single IIFE, simplifying script loading and enabling direct TypeScript imports in tests
- **Modular architecture**: Non-trivial fork features are extracted into isolated ES modules in `src/` rather than added inline to upstream files, keeping the diff footprint small for easier merge conflict resolution; as a result, `live.ts` is smaller than upstream despite the fork having many more features; modules expose functions via `globalThis` for compatibility with non-module scripts
- **TypeScript strict mode + XO linting**: Strict mode enabled for all fork-specific files; XO enforces consistent code style and quality across the codebase
- **Event-driven live page updates**: Replaced 500ms polling loops with longer intervals, timeouts, and event listeners; also consolidated `/invasions` and `/min` API calls into `worldState`
- **Lazy-loaded images**: Images load on demand rather than all at page load
- **Profile rate limiting**: Front proxy enforces a 23-hour per-user rate limit on profile fetch requests for logged-in users, plus a global limit of 10 requests per hour across all users
- **Weekly forecast Discord script**: Script for posting weekly forecast summaries to a Discord webhook; runs automatically via GitHub Actions ~1 hour before the weekly reset

## Tech Stack

- **Backend**: PHP
- **Frontend**: TypeScript, Bootstrap
- **Dev Server**: Vite (serves pre-rendered PHP pages with hot reload)
- **Build**: TypeScript compiler, PHP renderer
- **Testing**: Vitest + jsdom (unit), Playwright (E2E)
- **Dependencies**:
  - Bootstrap (CSS framework)
  - Showdown (Markdown parser)
  - warframe-public-export-plus (Warframe game data)

## Prerequisites

Before running this application locally, ensure you have the following installed:

- [PHP](https://www.php.net/downloads)
- [Node.js](https://nodejs.org/) (includes npm)

> [!IMPORTANT]
> For **Windows** users: the dev server relies on the `warframe-public-export-plus` directory symlink.
> Before cloning, make sure your Git client supports symlinks and has permission to create them.
> Enabling [Developer Mode](https://learn.microsoft.com/en-us/windows/advanced-settings/developer-mode#enable-developer-mode) in Windows Settings lets compatible clients create symlinks without administrator privileges.
> If Git checks out the link as a text file, much of the app is non-functional.

## Installation

1. Clone the fork:
   ```bash
   git clone https://github.com/dsinn/browse.wf.git
   cd browse.wf
   ```

   On Windows, enable symlink support in your Git client before cloning. With the Git CLI, add `-c core.symlinks=true` immediately after `git clone`.

2. Install npm dependencies:
   ```bash
   npm install
   ```

   After installation, check that `warframe-public-export-plus/dict.en.json` is readable from the repository root. If `warframe-public-export-plus` is a text file containing only `node_modules/warframe-public-export-plus`, enable symlink support and check out that path again. With the Git CLI, run the following from the repository root:

   ```bash
   git config --local core.symlinks true
   git checkout-index --force -- warframe-public-export-plus
   ```

## Running the Application

1. Start the development server:
   ```bash
   npm run dev
   ```

   Or with a custom port:
   ```bash
   PORT=8080 npm run dev
   ```

   This runs four processes concurrently:
   - **TypeScript compiler** (`tsc --watch`): Compiles `.ts` files to `typestripped/`
   - **esbuild** (`esbuild.config.js --watch`): Bundles fork modules into a single IIFE in `typestripped/`
   - **PHP renderer** (`scripts/render-pages.js --watch`): Renders PHP pages to static HTML in `public/`, re-renders when `.php` files change
   - **Vite dev server**: Serves the site with hot reload for PHP, TypeScript, and CSS changes

2. Check your browser for a tab on <http://localhost:60969>. (To skip this, run `BROWSER=none npm run dev`.)

3. The application should display with the message: "It's like a search engine, but for space ninjas."

## Development

- TypeScript source files (`.ts`) are compiled to JavaScript in the `typestripped/` directory
- PHP files are rendered to static HTML in `public/` and served by Vite
- The dev server watches for changes to `.php`, `.ts`, and `.css` files and auto-reloads the browser
- Changes to test files, config files, and documentation do not trigger reloads
- The app uses Bootstrap's dark theme by default
- The server runs on a fixed port (60969) to preserve localStorage data across restarts
- localStorage is used to store user inventory, notification preferences, and language settings

### Testing

The project uses two types of automated tests: unit tests (Vitest) and E2E tests (Playwright). See [test/README.md](test/README.md) for commands, debugging options, and testing strategies.

### Warframe API Proxy (Optional)

The Warframe API (`api.warframe.com`) does not send CORS headers, preventing direct browser fetches. The API's WAF also returns 403 for all requests originating from Cloudflare Worker egress IPs. This fork uses a two-hop proxy to work around both issues:

```mermaid
flowchart LR
    A["browse.wf<br/>(browser)"] --> B["Front proxy<br/>(Cloudflare Worker)"]
    A -->|"auth &amp; cloud sync"| E["Supabase"]
    B -->|"rate limit check<br/>(profile requests)"| E
    B --> C["Private proxy"]
    C --> D["api.warframe.com<br/>content.warframe.com"]
```

| Component | Responsibilities |
|---|---|
| **browse.wf** | Initiates API requests; supplies auth token |
| **Front proxy** | Enforces CORS, validates the auth token, validates and routes requests to the private proxy; for `/profile` requests, requires `DATABASE_URL` to be configured, verifies Discord login, and enforces a 23-hour per-user rate limit and a global limit of 10 requests per hour |
| **Private proxy** | Forwards requests to the Warframe API via plain HTTP fetch from a non-Cloudflare IP |
| **Warframe API** | Source of world state and player profile data |

See [warframe-api-front-proxy](https://github.com/dsinn/warframe-api-front-proxy) for the Worker and its private proxy interface specification. An example private proxy implementation is available [here](https://gist.github.com/dsinn/1fe1847b696952bfc4884a0a35afa5f5).

<details>
<summary>Abridged Architecture Decision Record</summary>

**Context**

The Warframe API (`api.warframe.com`) does not send CORS headers, preventing browser-based apps from fetching it directly. A server-side proxy is the standard solution, but the API's WAF (Akamai) returns 403 for all requests originating from Cloudflare Worker egress IPs, regardless of request headers.

**Options considered**

- **Direct browser fetch** — blocked by missing CORS headers
- **Single serverless proxy** — blocked by Cloudflare egress IPs being rejected by the WAF
- **GitHub Actions scheduled job** — would require regular workflow runs to keep a cached copy fresh; rejected as operationally fragile
- **Two-hop proxy via shared hosting** — shared hosting providers make plain HTTP requests from a non-Cloudflare IP; a Cloudflare Worker can act as the public-facing layer while delegating the actual fetch to the shared host

**Decision**

Use a two-hop architecture. The two components are named by their role in the chain:

- **Front proxy** — the public-facing Cloudflare Worker; because its URL is public, it enforces CORS, token authentication, input validation, and strict route-to-upstream mappings
- **Private proxy** — its URL is kept secret and known only to the front proxy; intentionally kept as simple as possible (accept a `?url=` parameter, fetch it, return the response) so that the contract is easy to implement in whatever language the host provider supports

**Consequences**

- The Warframe API receives requests from a non-Cloudflare IP, bypassing the WAF block ✓
- CORS and auth are handled at the Cloudflare edge, not on shared hosting ✓
- The private proxy URL is kept secret; only the front proxy URL is exposed to clients ✓
- Requires maintaining two deployed services instead of one ✗
- Depends on shared hosting remaining available and on a non-blocked IP range ✗

</details>

The app defaults to using the front proxy at `https://warframe-api-front-proxy.dsinn69.workers.dev`. To use it, add the token to your `.env`:

```dotenv
WARFRAME_API_FRONT_PROXY_TOKEN=<value of X-Warframe-API-Front-Proxy-Token from browser dev tools>
```

To use a different front proxy, also set:

```dotenv
WARFRAME_API_FRONT_PROXY_BASE_URL=https://your-worker.workers.dev
```

> **Note for downstream forks:** The front proxy validates `ALLOWED_HOST`, so the default front proxy will reject requests from your fork's domain. You must deploy your own front proxy and private proxy — see [warframe-api-front-proxy](https://github.com/dsinn/warframe-api-front-proxy) and [warframe-api-private-proxy-php](https://github.com/dsinn/warframe-api-private-proxy-php).

If cloud sync is enabled, set two additional Worker secrets to enable per-user profile rate limiting: `DATABASE_URL` (same as `VITE_DATABASE_URL`) and `DATABASE_SERVICE_ROLE_KEY` (from the database dashboard → Project Settings → API → service_role).

### Cloud Sync (Optional)

This app stores all preferences locally in your browser by default. Cloud sync uses Discord for authentication, and the instructions below are tailored for Supabase as the storage backend.

If you want to enable cloud sync to backup preferences and sync across devices:

1. **Create a database project** at https://supabase.com
   - Get your Project URL and anon key from Project Settings → API
   - Expose the "public" schema in Settings → API → "Extra exposed schemas" (add `public` to the list)
   - Run `cloud-sync-schema.sql` in the SQL Editor to create the database schema (also includes rate limiting columns and a stored procedure used by the front proxy)
   - Enable Realtime for the `user_data` table in Database → Replication (for instant cross-device sync)
   - Configure redirect URLs in Authentication → URL Configuration:
     - Set **Site URL** to your production URL (e.g., `https://dsinn.github.io`)
     - Add **Redirect URLs**: `https://dsinn.github.io/browse.wf/**` for production, `http://127.0.0.1:60969/**` for local dev
   - Optional: Disable the email provider in Authentication → Providers (security best practice since we only use Discord)
   - Optional: Lower JWT expiry in Authentication → Settings to reduce the risk window during OAuth sign-in (tokens briefly appear in the browser's URL bar before automatic cleanup; shorter expiry limits how long captured tokens remain valid without affecting session length)

2. **Set up Discord OAuth** at https://discord.com/developers/applications
   - Create a new application
   - Add your Supabase callback URL to OAuth2 redirects
   - Connect Discord to Supabase in Authentication → Providers

3. **Configure environment variables**:
   - Copy `.env.example` to `.env`
   - Add your Supabase credentials
   - For deployment, add them to GitHub Secrets

For detailed setup instructions, see:
- [Supabase Auth with Discord](https://supabase.com/docs/guides/auth/social-login/auth-discord)
- [Discord OAuth2 Documentation](https://discord.com/developers/docs/topics/oauth2)

**Privacy:** Discord OAuth authentication stores your Discord username, email address, app preferences, and form data in Supabase. This data is only accessible to you and the site owner, protected by Supabase's authentication system.

## Project Structure

- `*.php` - PHP page templates
- `*.ts` - TypeScript source files
- `components/` - Reusable PHP components (navbar, common JS includes)
- `docs/` - Architecture decision records and design docs
- `e2e/` - Playwright E2E tests
- `public/` - Pre-rendered HTML for Vite dev server (generated, do not edit)
- `scripts/` - Dev and build scripts (dev server launcher, PHP page renderer, Discord post script)
- `src/` - Fork-specific TypeScript modules and CSS files
- `supplemental-data/` - Additional game data and utilities
- `test/` - Vitest unit tests and test helpers
- `typestripped/` - Compiled JavaScript output (generated, do not edit)

## Available Scripts

### Development

- `npm run dev` - Start development server with TypeScript watch mode
- `npm run lint` - Run ESLint on TypeScript files
- `npm run typecheck` - Run TypeScript type checking
- `npm run compile` - Type check and bundle fork modules with esbuild
- `npm run build` - Build static site for GitHub Pages deployment

### Testing

See [test/README.md](test/README.md) for all test commands and options.

### Scripts

- `npm run weekly-forecast:post` - Post the weekly forecast summary to Discord

## Deployment

This fork can be deployed to GitHub Pages using the included workflow.

### Manual Deployment

1. Build the static site locally:
   ```bash
   npm run build
   ```
   This compiles TypeScript, renders all PHP files to HTML, and prepares assets in the `dist/` directory.

2. The build script automatically:
   - Compiles TypeScript to JavaScript (`typestripped/`)
   - Renders all PHP files to static HTML
   - Rewrites paths for the `/browse.wf/` base path
   - Copies all necessary assets (JS, data files, etc.)

### GitHub Actions Deployment

Deploy to GitHub Pages via GitHub Actions:

1. Go to your repository's **Actions** tab
2. Select **Deploy to GitHub Pages** workflow
3. Click **Run workflow**
4. Site will be available at: `https://<username>.github.io/browse.wf/`

The workflow is manually triggered only. It builds the site and pushes to the `gh-pages` branch.

## Notes

- The development server runs on port 60969 by default (configurable via `PORT` environment variable)
- Using a fixed port ensures localStorage data (inventory, preferences) persists across server restarts
- TypeScript compilation happens automatically in watch mode; source maps are generated for debugging
- PHP pages are auto-discovered (any `.php` file in the root, excluding partials and config files)

## Example Git Hooks

These mirror the checks that run in CI.

### `.git/hooks/pre-commit`

```shell
#!/bin/bash
set -e

echo "Running pre-commit checks..."

echo "→ Linting TypeScript files..."
npm run lint

echo "→ Type checking..."
npm exec tsc

echo "✓ Pre-commit checks passed"
```

### `.git/hooks/pre-push`

```shell
#!/bin/bash
set -e

echo "Running pre-push checks..."

echo "→ Running tests..."
npm test -- --run --reporter=dot --silent

echo "→ Testing build..."
npm run build

echo "✓ Pre-push checks passed"
```
