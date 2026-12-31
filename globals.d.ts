/**
 Global type declarations for libraries that extend the window object
 */

type IMongoDate = {
	$date: {
		$numberLong: string;
	};
};

type IWorldStateInvasion = {
	_id: {$oid: string};
	Node: string;
	Count: number;
	Goal: number;
	Faction: string;
	DefenderFaction: string;
	Completed: boolean;
	Activation: IMongoDate;
	AttackerReward: never[] | {countedItems: Array<{ItemType: string; ItemCount: number}>};
	DefenderReward: never[] | {countedItems: Array<{ItemType: string; ItemCount: number}>};
};

type IDescent = {
	Activation: IMongoDate;
	Expiry: IMongoDate;
	Challenges: Array<{
		Index: number;
		Type: string;
		Challenge: string;
		Level: string;
		Specs: string[];
		Auras: string[];
	}>;
	Hard?: boolean;
	RandSeed?: number;
};

// Mirrors the worldState type declared in live.ts — kept in sync to avoid TS2717 redeclaration conflicts
type IWorldState = {
	ActiveMissions?: any[];
	Conquests?: any[];
	Descents?: IDescent[];
	EndlessXpSchedule?: any[];
	Events?: any[];
	Goals?: any[];
	Alerts?: any[];
	Invasions?: IWorldStateInvasion[];
	KnownCalendarSeasons?: any[];
	PrimeVaultTraders?: Array<{
		PrimeLegendsManifest?: Array<{ItemType: string; PrimePrice: number}>;
	}>;
	VoidStorms?: any[];
	Sorties?: any[];
	LiteSorties?: any[];
	DailyDeals?: any[];
	SyndicateMissions?: any[];
	Tmp?: string;
};

type IRegion = {
	[key: string]: any;
	name: string;
	systemIndex: number;
	systemName: string;
	nodeType: number;
	masteryReq: number;
	missionType: string;
};

// Upstream functions from common.js / live.ts used by fork modules
declare function getDictPromise(): Promise<Record<string, string>>;
declare function createExpiryBadge(expiry: number, expiredLabel?: string): HTMLSpanElement;
declare function createCompletionToggle(oid: string): HTMLAnchorElement;
declare function setImageSource(img: HTMLImageElement, icon: string): void;
declare function toTitleCase(string_: string): string;

/* eslint-disable capitalized-comments -- The comments below start with backticked code identifiers */
// `interface` augments Window in script .d.ts files when written at the top level (not inside
// `declare global`). The `declare global` wrapper is only needed in module-style .d.ts files;
// since this file has no import/export it is already in script/global scope.
// eslint-disable-next-line @typescript-eslint/consistent-type-definitions
interface Window {
	bootstrap?: any;
	showdown?: any;
	onLanguageUpdate?: () => void;
	__ENV__?: {
		VITE_ENV?: string;
		VITE_DATABASE_URL?: string;
		VITE_DATABASE_ANON_KEY?: string;
		WARFRAME_API_FRONT_PROXY_BASE_URL?: string;
		WARFRAME_API_FRONT_PROXY_TOKEN?: string;
	};

	// PHP-injected globals (double-underscore prefix by convention)

	__profileParams?: URLSearchParams;

	__showAutoFetchFlow?: boolean;

	// ── Upstream globals (live.ts / common.js / profile.ts) ─────────────────────
	// Optional since they are not present on all pages
	// Note: arbys, bountyCycle, incursions_expiry, incursions_today, worldState,
	// dict, and osdict are declared in live.ts/index.ts with specific types and cannot be
	// redeclared here without TS2717 conflicts in the main build (tsconfig.json compiles
	// both live.ts and globals.d.ts together). Fork modules use (window as any).X for those.

	activateTab?: (tab: string) => void;
	addTooltip?: (element: HTMLElement, title: string) => void;
	baseSuitTypes?: string[];
	checkLoadButtonState?: () => void;
	createCompletionToggle?: (oid: string) => HTMLAnchorElement;
	createExpiryBadge?: (expiry: number, expiredLabel?: string) => HTMLSpanElement;
	// Upstream names — cannot be renamed

	dicts_promise?: Promise<void>;
	ExportChallenges?: Record<string, any>;
	ExportEnemies?: Record<string, any>;
	ExportFactions?: Record<string, any>;
	ExportImages?: Record<string, any>;
	ExportRegions?: Record<string, any>;
	// Upstream names — cannot be renamed

	ExportMissionTypes_promise?: Promise<void>;

	ExportRegions_promise?: Promise<void>;
	getDictPromise?: () => Promise<Record<string, string>>;
	getItemNamePromise?: (itemType: string) => Promise<string>;
	getOSDictPromise?: () => Promise<Record<string, string>>;
	invigorationNames?: Record<string, string>;
	isOidMarkedAsCompleted?: (oid: string) => boolean;
	logger?: {debug: (...args: any[]) => void; log: (...args: any[]) => void; info: (...args: any[]) => void; warn: (...args: any[]) => void; error: (...args: any[]) => void};
	profile?: any;
	refreshCollapseStatus?: (elm: HTMLElement) => void;
	refreshNotifStatus?: (elm: HTMLElement) => void;
	renderFissures?: () => Promise<void>;
	renderProfile?: () => void;
	saveSettings?: () => void;
	sendNotification?: (message: string) => void;
	scheduleAt?: (timestampMs: number, callback: () => unknown) => () => void;
	startWorldStatePolling?: (onSnapshot: () => void, onInitialSnapshot: () => void) => void;
	setDatum?: (name: string, value: string, expiry?: number) => void;
	setImageSource?: (img: HTMLImageElement, icon: string) => void;
	toggleOidCompletion?: (oid: string) => void;
	toTitleCase?: (string_: string) => string;
	updateBountyCycleLocalised?: () => void;
	updateCircuitLocalised?: () => void;
	updateFissures?: (shouldForce?: boolean) => Promise<void>;
	updateIncursionsLocalised?: () => Promise<void>;
	updateLog?: () => void;

	// ── Fork-exposed globals (src/ modules) ─────────────────────────────────────

	// src/live/fissure-filters.ts
	initializeFissureMissionFilters?: (onFilterChange: () => void) => void;

	// src/arbys/settings.ts
	initializeSettingsButtons?: () => void;

	// src/arbys/tilesets.ts
	appendTilesetText?: (span: HTMLElement, node: any) => void;
	isTilesetChecked?: (node: any) => boolean;
	updateTilesetNextOccurrence?: (node: any, timestamp: number, dateText: string, detailText: string) => void;

	// src/arbys/title.ts
	updateArbyTitle?: (firstArbyTimestamp: number | undefined) => void;

	// src/archimedea/data.ts
	resolveArchimedea?: (...args: any[]) => Promise<any>;

	// src/archimedea/helpers.ts
	renderArchimedeaTable?: (container: HTMLElement, archimedea: any, archimedeaType: 'CT_LAB' | 'CT_HEX') => Promise<void>;
	renderArchimedeaMissions?: (missions: Array<{
		type: string; variant: string; variantDesc: string | undefined;
		conditions: Array<{name: string; desc: string | undefined}>;
	}>) => HTMLTableSectionElement;
	renderArchimedeaFrameVariables?: (frameVariables: Array<{name: string; desc: string | undefined}>) => HTMLTableRowElement;

	// src/archwing-icon.ts
	makeArchwingIcon?: (className?: string) => HTMLImageElement;

	// src/calendar-seasons/data.ts
	SEASON_LABELS?: Record<string, string>;
	camelToWords?: (s: string) => string;
	formatSeasonDay?: (day: number) => string;
	getSeasonLabel?: (season: string) => string;
	resolveCalendarSeasonDays?: (season: any, dict: Record<string, string>) => Promise<any[]>;

	// src/calendar-seasons/index.ts
	renderCalendarSeasonPane?: (season: any) => Promise<HTMLDivElement>;
	updateCalendarSeason?: () => Promise<void>;

	// src/clan-weekly/index.ts
	updateClanWeekly?: () => Promise<void>;

	// src/card-filters.ts
	getFilterValue?: (cardName: string, filterType: string, defaultValue: string) => string;
	initializeCardFilters?: (cardName: string, onFilterChange: () => void) => void;
	initializeFilterToggles?: () => void;
	isFilterEnabled?: (cardName: string, filterType: string) => boolean;
	refreshFilterStatus?: (elm: HTMLElement) => void;

	// src/cloud-sync/trigger.ts
	triggerCloudSync?: () => void;
	triggerCloudSyncWithDebounce?: () => void;
	// eslint-disable-next-line @typescript-eslint/naming-convention
	__getSupabaseAccessToken?: () => Promise<string | undefined>;

	// src/descendia/data.ts
	ARENA_EMOJI?: Record<string, string>;
	resolveDescentChallenges?: (...args: any[]) => any;

	// src/descendia/index.ts
	renderDescentChallenges?: (descent: IDescent, dict: Record<string, string>) => HTMLTableSectionElement;
	updateDescendia?: () => void;

	// src/helpers/string-helpers.ts
	escapeHtml?: (string_: string) => string;
	pluralize?: (count: number, singular: string, plural?: string) => string;

	// src/helpers/tileset-helpers.ts
	formatTileset?: (tileset: any) => string;
	getTileset?: (node: any) => string | undefined;

	// src/helpers/time-helpers.ts
	totwo?: (number_: number) => string;
	formattz?: (offsetMinutes: number) => string;

	// src/invigorations.ts
	getWeekIndex?: (timestamp: number) => number;
	initInvigorations?: (names: Record<string, string>) => void;
	initInvigorationsFromCache?: (wasInventoryDataUsed: boolean) => void;
	loadCache?: () => Record<number, any>;
	populateInvigorationGrid?: (prefix: string, response: any, suits?: string[]) => void;
	preFillForm?: (username: string, isPeek: boolean, suits: string[]) => void;
	saveToCache?: (request: any, response: any) => void;
	showHistory?: (currentWeek: number, cache: Record<number, any>) => void;
	showResults?: (response: any, request: any) => void;

	// src/live/alerts.ts
	resolveAlertStrings?: (missionInfo: {location: string; missionType: string; faction: string}) => {
		mission: string; faction: string; location: string; tileset: string;
	};
	makeAlertMissionIcons?: (missionInfo: any) => Promise<Array<string | Node>>;
	makeAlertMissionType?: (name: string, missionInfo: {missionType: string; maxWaveNum?: number}) => string | HTMLElement;

	// src/live/bounties.ts
	applyBountyFilters?: (syndicateTag: string, rows: NodeListOf<Element>) => void;
	renderAllyIcon?: (allyName: string, allyCell: Element) => void;

	// src/live/bounty-checkboxes.ts
	updateBountyCheckboxes?: () => void;

	// src/live/bounty-filters.ts
	initializeBountyFilters?: () => void;
	initializeBountyFiltersAll?: () => void;

	// src/live/checkbox-linking.ts
	applyCheckboxLinking?: (element: HTMLElement, isChecked: boolean) => void;

	// src/live/circuit.ts
	updateCircuitChoices?: () => void;

	// src/live/completion-toggles.ts
	setCompletionToggle?: (elm: HTMLAnchorElement, isCompleted: boolean) => void;

	// src/live/fissures.ts
	fissureTiers?: any;

	// src/live/goals.ts
	renderGoals?: (body: HTMLElement, goals: any[], names: string[]) => void;

	// src/live/invasions.ts
	updateInvasions?: () => Promise<void>;

	// src/live/news.ts
	updateNewsTicker?: (shouldForce?: boolean) => void;

	// src/live/news-mark-read.ts
	initializeMarkAsRead?: () => void;
	isNewsItemRead?: (item: any) => boolean;
	markNewsItemAsRead?: (item: any, element: HTMLElement) => void;
	setNewsItemData?: (item: any, element: HTMLElement) => void;

	// src/live/prime-legends.ts
	initPrimeLegends?: (dictPromise: Promise<Record<string, string>>) => () => Promise<void>;

	// src/live/sortie.ts
	appendSortieLocation?: (td: HTMLTableCellElement, node: any, tileset: string) => void;

	// src/live/sync.ts
	initLiveSync?: () => void;

	// src/live/weekly.ts
	filterWeeklyMissions?: () => void;
	updateWeekly?: () => void;

	// src/profile/ability-stats.ts
	renderAbilityStats?: (profile: any) => Promise<void>;

	// src/profile/daily-standing.ts
	appendDailyStanding?: (body: HTMLElement, tag: string) => void;

	// src/profile/death-marks.ts
	renderDeathMarks?: (profile: any) => void;

	// src/profile/deferred-render.ts
	deferStatsPanel?: (name: string, render: () => void) => void;

	// src/profile/discriminator.ts
	getDiscriminator?: (name: string, platformId: number) => number | undefined;

	// src/profile/enemy-stats.ts
	augmentEnemyStats?: (...args: any[]) => void;

	// src/profile/equipment-stats.ts
	augmentEquipmentStats?: (profile: any) => Promise<void>;

	// src/profile/mission-extras.ts
	augmentMissionRow?: (tr: HTMLTableRowElement, mission: {Tag: string; Completes?: number; Tier?: number}) => void;

	// src/profile/profile-extras.ts
	renderProfileExtras?: (profile: any) => Promise<void>;

	// src/profile/race-stats.ts
	renderRaceStats?: (profile: any) => void;

	// src/profile/stats-filters.ts
	ENEMY_FACTIONS?: Array<{tooltip: string; icon?: string; factions: string[]}>;
	EQUIPMENT_CATEGORIES?: Record<string, {tooltip: string; icon: string; displayText?: string}>;
	getEnemyFactionLabel?: (faction: string) => string | undefined;
	getEquipmentCategoryLabel?: (productCategory: string) => string | undefined;
	initStatsFilterBar?: (...args: any[]) => void;

	// src/profile/stats-overview.ts
	renderStatsOverview?: (profile: any) => void;

	// src/profile/stats-tooltips.ts
	addCipherAvgTooltip?: (elm: HTMLElement, profile: any) => void;
	addStatPercentage?: (stat: string, value: number) => void;
	addTimeStatTooltip?: (elm: HTMLElement, stat: string, value: number) => void;
	clearStatTooltips?: (container: Element) => void;

	// src/profile/syndicate-addons.ts
	appendSyndicateProgressBar?: (...args: any[]) => void;

	// src/profile/workflow.ts
	cloudSyncEvent?: Promise<string>;
	fetchProfile?: () => void;
	loadInitialProfile?: () => Promise<unknown>;
	loadProfile?: (file?: File) => Promise<void>;
	onAccountIdManualInput?: () => void;
	onDownloadLinkLeftClick?: (event: Event) => void;
	onDownloadLinkRightClick?: (event: Event) => void;
	onPlatformChange?: () => void;
	profileWorkflowReady?: (syncResult: string, shouldShowAutoFetchFlow: boolean) => void;
	updateProfileAge?: () => void;

	// src/public-export-fetcher.ts
	fetchExport?: (name: string) => Promise<any>;

	// src/short-timer-badge.ts
	createShortTimerBadge?: (timestamp: number, expiredLabel: string, extraClasses?: string) => HTMLSpanElement;
	initializeShortTimerBadges?: () => void;

	// src/warframe-api-proxy-client.ts
	WarframeApiFrontProxyClient?: {
		fetchWorldState(): Promise<any>;
		fetchProfile(platform: string, playerId: string): Promise<{status: number; data: any; nextFetchAvailableAt: number | undefined}>;
	};

	// E2e test helpers injected into the browser context
	getErrors?: () => string[];
}

declare global {
	// Environment config injected by PHP into the page
	// Double-underscore prefix is an intentional convention to signal PHP-injected globals
	// eslint-disable-next-line @typescript-eslint/naming-convention
	var __ENV__: Window['__ENV__'];
}
/* eslint-enable capitalized-comments */
