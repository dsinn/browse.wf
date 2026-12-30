/**
 Alerts card helpers (fork-specific)
 */
import type {IRegion} from 'warframe-public-export-plus';
import {makeArchwingIcon} from '../archwing-icon.js';
import {lastPathSegment} from '../helpers/path-helpers.js';
import {getRegionLocation} from '../helpers/region-names.js';
import {pascalToTitleCase} from '../helpers/string-helpers.js';
import {formatTileset, getTileset} from '../helpers/tileset-helpers.js';
import {fetchExport} from '../public-export-fetcher.js';
import {addTooltip} from '../tooltip.js';
import {resolveTranslation} from '../translation-fallback.js';

// `common.js`
declare function setImageSource(img: HTMLImageElement, icon: string): void;
declare const dict: Record<string, string>;
declare const osdict: Record<string, string>;
declare const ExportRegions: Record<string, IRegion>;
declare const ExportMissionTypes: Record<string, {name: string}>;
declare const ExportFactions: Record<string, {name: string}>;

const warnedMissionTypes = new Set<string>();

function formatIdentifier(id: string): string {
	return toTitleCase(id.replace(/^(?:MT|FC)_/u, '').replaceAll('_', ' '));
}

// New alerts can arrive before their public exports or translations.
export function resolveAlertStrings({location, missionType, faction}: {location: string; missionType: string; faction: string}) {
	const node = ExportRegions[location];
	const mission = dict[ExportMissionTypes[missionType]?.name]
		?? (node?.missionType === missionType ? dict[node.missionName] : undefined);
	if (!mission && !warnedMissionTypes.has(missionType)) {
		warnedMissionTypes.add(missionType);
		console.warn(`No translation for alert mission type ${missionType} at ${location}. Displaying its identifier as a title.`);
	}

	return {
		mission: mission ? toTitleCase(mission) : formatIdentifier(missionType),
		faction: dict[ExportFactions[faction]?.name] ?? formatIdentifier(faction),
		location: node ? getRegionLocation(node, location, dict) : location,
		tileset: formatTileset(node && getTileset(node)),
	};
}

const NIGHTMARE_ICON_PATH = '/Lotus/Interface/Icons/Episodes/Weekly/NightmareMissions.png';
const DESCRIPTION_ICONS: Record<string, string> = {
	'/Lotus/Language/Alerts/LotusGiftDesc': '🎁',
	'/Lotus/Language/Alerts/WaterFightAlertMissionDesc': '🔫',
};

function formatAlertDescription(path: string): string {
	const eventSuffix = '/EventAlertTitle';
	return path.endsWith(eventSuffix)
		? `${pascalToTitleCase(lastPathSegment(path.slice(0, -eventSuffix.length)))} Event`
		: pascalToTitleCase(lastPathSegment(path).replace(/(?:AlertMissionDesc|Alert|Desc|(?<=Event)AlertTitle)$/u, ''));
}

/**
 Creates an alert description icon, with its translated description or a readable path fallback as a tooltip.
 */
export function makeAlertDescriptionIcon(descText?: string): HTMLElement | undefined {
	if (!descText) {
		return undefined;
	}

	const title = resolveTranslation(descText, dict, osdict) ?? formatAlertDescription(descText);
	const icon = document.createElement('span');
	icon.className = 'alert-description-icon';
	icon.role = 'img';
	icon.ariaLabel = title;
	icon.textContent = DESCRIPTION_ICONS[descText] ?? 'ℹ️';
	addTooltip(icon, title);
	return icon;
}

/**
 Creates a mission type label, with a waves tooltip for Defense alerts that specify a wave count.
 */
export function makeAlertMissionType(name: string, missionInfo: {missionType: string; maxWaveNum?: number}): string | HTMLElement {
	if (missionInfo.missionType !== 'MT_DEFENSE' || missionInfo.maxWaveNum === undefined) {
		return name;
	}

	const mission = document.createElement('abbr');
	mission.textContent = name;
	addTooltip(mission, `Waves: ${missionInfo.maxWaveNum}`);
	return mission;
}

/**
 Joins an alert's reward names into one comma-delimited line.
 Credits always come last, regardless of how many other rewards there are.

 @param rewardNames - Display names of the non-credit rewards, in display order
 @param credits - The credit reward
 */
export function formatAlertRewards(rewardNames: string[], credits: number): string {
	return [...rewardNames, `${credits.toLocaleString()} Credits`].join(', ');
}

async function makeQuestLockIcon(questRequest: string): Promise<HTMLElement> {
	const questName = await window.getItemNamePromise!(questRequest);
	const displayName = questName === questRequest
		? pascalToTitleCase(lastPathSegment(questRequest).replace(/QuestKeyChain$/u, ''))
		: questName;
	const title = `Requires quest: ${displayName}`;
	const lock = document.createElement('span');
	lock.className = 'alert-quest-lock';
	lock.role = 'img';
	lock.ariaLabel = title;
	// U+FE0E (invisible) after the lock requests its monochrome text presentation
	lock.textContent = '🔒︎';
	addTooltip(lock, title);
	return lock;
}

function makeNightmareIcon(): HTMLImageElement {
	const img = document.createElement('img');
	img.className = 'alert-nightmare-icon';
	img.alt = 'Nightmare';
	setImageSource(img, NIGHTMARE_ICON_PATH);
	addTooltip(img, 'Nightmare');
	return img;
}

/**
 Creates the icons shown after an alert's location for its description and mission requirements,
 preceded by spaces so they can be appended directly. The quest lock sits directly against the description icon.

 @param missionInfo - The alert's mission details from worldState
 */
export async function makeAlertMissionIcons(missionInfo: any): Promise<Array<string | Node>> {
	const isArchwing = Boolean(missionInfo.archwingRequired || missionInfo.isSharkwingMission);
	if (isArchwing || missionInfo.nightmare) {
		// The icons' image sources are looked up in ExportImages
		window.ExportImages = await fetchExport('ExportImages');
	}

	const description = makeAlertDescriptionIcon(missionInfo.descText);
	const icons = [
		...(isArchwing ? [makeArchwingIcon('alert-archwing-icon')] : []),
		...(missionInfo.nightmare ? [makeNightmareIcon()] : []),
		...(description ? [description] : []),
		...(missionInfo.questReq ? [await makeQuestLockIcon(missionInfo.questReq)] : []),
	];
	return icons.flatMap((icon, index) => description && icons[index - 1] === description ? [icon] : [' ', icon]);
}

(window as any).formatAlertRewards = formatAlertRewards;
window.makeAlertMissionIcons = makeAlertMissionIcons;
window.makeAlertMissionType = makeAlertMissionType;
window.resolveAlertStrings = resolveAlertStrings;
