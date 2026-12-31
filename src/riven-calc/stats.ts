import {PHYSICAL_DAMAGE_BY_STAT_TAG} from './data.js';
import {type DisplayKind, type StatMaths} from './formula.js';

export type StatDef = StatMaths & {
	tag: string;
	/**
	Dictionary key of the display template, e.g. "|val|% Critical Chance".
	*/
	labelKey: string;
	canBeBuff: boolean;
	canBeCurse: boolean;
	/**
	True for traits made by Riven Splicing.
	*/
	spliced: boolean;
};

const UPGRADES_PREFIX = '/Lotus/Upgrades/Mods/Randomized/';

// Export Plus still ships these pre-Tau coefficients. Update 45's Public Export uses 0.02 across all Riven classes.
const PRE_TAU_PHYSICAL_BASE_VALUES = new Set([0.01, 0.0133, 0.01333, 0.013333]);
const TAU_PHYSICAL_BASE_VALUE = 0.02;

/**
Stats whose in-game number is a multiplier rather than a percentage.
*/
const MULTIPLIER_TAGS = new Set([
	'WeaponFactionDamageCorpus',
	'WeaponFactionDamageGrineer',
	'WeaponFactionDamageInfested',
	'WeaponFactionDamageOrokin',
	'WeaponFactionDamageScaldra',
	'WeaponFactionDamageTechrot',
	'WeaponMeleeFactionDamageCorpus',
	'WeaponMeleeFactionDamageGrineer',
	'WeaponMeleeFactionDamageInfested',
]);

/**
Stats that the game shows with the sign reversed: a negative base value is the improvement.
*/
const REVERSED_TAGS = new Set(['WeaponAmmoEfficiency']);

/**
Stats whose in-game number is a plain quantity (seconds, metres, combo count) rather than a percentage.
*/
const DECIMAL_TAGS = new Set([
	'ComboDurationMod',
	'WeaponMeleeComboInitialBonusMod',
	'WeaponMeleeRangeIncMod',
	'WeaponPunctureDepthMod',
]);

function getDisplayKind(tag: string): DisplayKind {
	if (MULTIPLIER_TAGS.has(tag)) {
		return 'multiplier';
	}

	return DECIMAL_TAGS.has(tag) ? 'decimal' : 'percent';
}

/**
 Reads the stats a Riven of the given class can roll from ExportUpgrades and applies calculator overrides.
 */
export function getRivenStats(rivenClassKey: string, exportUpgrades: Record<string, any>): StatDef[] {
	const entries: any[] = exportUpgrades[UPGRADES_PREFIX + rivenClassKey]?.upgradeEntries ?? [];
	const stats = entries.map((entry): StatDef => {
		const upgradeValue = entry.upgradeValues[0];
		const hasPreTauPhysicalBase = Object.hasOwn(PHYSICAL_DAMAGE_BY_STAT_TAG, entry.tag)
			&& PRE_TAU_PHYSICAL_BASE_VALUES.has(upgradeValue.value);
		return {
			tag: entry.tag,
			baseValue: hasPreTauPhysicalBase ? TAU_PHYSICAL_BASE_VALUE : upgradeValue.value,
			labelKey: upgradeValue.locTag,
			displayKind: getDisplayKind(entry.tag),
			reverseDisplay: upgradeValue.reverseValueSymbol === true || REVERSED_TAGS.has(entry.tag),
			canBeBuff: entry.canBeBuff,
			canBeCurse: entry.canBeCurse,
			spliced: entry.isAdvancedTrait === true,
		};
	});

	return stats;
}
