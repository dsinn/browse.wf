/**
 Which pairs of traits can be spliced into which spliced trait.

 Which Riven types can roll a spliced trait at all is in ./data.ts, so a type that cannot roll one is not shown its
 recipes either.
 */
import {MELEE_CLASSES, RIVEN_CLASSES} from './data.js';
import {groupStats} from './groups.js';
import {getRivenStats, type StatDef} from './stats.js';

/**
A trait that goes into a splice: one tag, or the tags of its ranged and melee versions (melee weapons have a
Melee Damage trait of their own, for example).
*/
type Ingredient = string | {ranged: string; melee: string};

/**
A spliced trait, with the pairs of traits that each make it.
*/
export type SplicedTraitRecipes = {
	spliced: StatDef;
	ingredients: ReadonlyArray<readonly [StatDef, StatDef]>;
};

/**
The spliced traits that are listed together (see ./groups.ts).
*/
export type RecipeGroup = {
	id: string;
	traits: SplicedTraitRecipes[];
};

const DAMAGE: Ingredient = {ranged: 'WeaponDamageAmountMod', melee: 'WeaponMeleeDamageMod'};
const CORPUS: Ingredient = {ranged: 'WeaponFactionDamageCorpus', melee: 'WeaponMeleeFactionDamageCorpus'};
const GRINEER: Ingredient = {ranged: 'WeaponFactionDamageGrineer', melee: 'WeaponMeleeFactionDamageGrineer'};
const INFESTED: Ingredient = {ranged: 'WeaponFactionDamageInfested', melee: 'WeaponMeleeFactionDamageInfested'};
const HEAT = 'WeaponFireDamageMod';
const COLD = 'WeaponFreezeDamageMod';
const ELECTRICITY = 'WeaponElectricityDamageMod';
const TOXIN = 'WeaponToxinDamageMod';
// Fire Rate on ranged weapons, Attack Speed on melee weapons
const SPEED = 'WeaponFireRateMod';

/**
The pairs of traits that make each spliced trait, by the spliced trait's tag.
*/
export const SPLICE_RECIPES: Readonly<Record<string, ReadonlyArray<readonly [Ingredient, Ingredient]>>> = {
	SplicedWeakpointDamage: [[DAMAGE, 'WeaponZoomFovMod'], [DAMAGE, 'WeaponFireIterationsMod']],
	SplicedWeakpointCriticalChance: [['WeaponCritChanceMod', 'WeaponZoomFovMod'], ['WeaponCritChanceMod', 'WeaponFireIterationsMod']],
	SplicedAmmoEfficiency: [['WeaponClipMaxMod', 'WeaponReloadSpeedMod'], ['WeaponRecoilReductionMod', 'WeaponAmmoMaxMod']],
	SplicedReloadWhileHolstered: [['WeaponAmmoMaxMod', 'WeaponReloadSpeedMod'], ['WeaponAmmoMaxMod', 'WeaponClipMaxMod']],
	SplicedHeavyAttackDamage: [['WeaponMeleeComboEfficiencyMod', 'WeaponMeleeComboBonusOnHitMod']],
	SplicedHeavyAttackWindupSpeed: [['WeaponMeleeComboEfficiencyMod', 'ComboDurationMod']],
	SplicedParryAngle: [[SPEED, 'WeaponMeleeRangeIncMod']],
	SplicedSlamDamage: [[DAMAGE, SPEED]],
	SplicedStatusDamage: [[DAMAGE, 'WeaponStunChanceMod']],
	SplicedBlastDamage: [[HEAT, COLD]],
	SplicedCorrosiveDamage: [[TOXIN, ELECTRICITY]],
	SplicedGasDamage: [[TOXIN, HEAT]],
	SplicedMagneticDamage: [[ELECTRICITY, COLD]],
	SplicedRadiationDamage: [[HEAT, ELECTRICITY]],
	SplicedViralDamage: [[TOXIN, COLD]],
	SplicedOrokinDamage: [[CORPUS, GRINEER]],
	SplicedScaldraDamage: [[INFESTED, GRINEER]],
	SplicedTechrotDamage: [[CORPUS, INFESTED]],
};

/**
The recipes for the spliced traits that a Riven type can roll, in the groups and the order of the spliced traits on the page.
*/
export function getSpliceRecipes(rivenClassKey: string, exportUpgrades: Record<string, any>): RecipeGroup[] {
	const stats = getRivenStats(rivenClassKey, exportUpgrades);
	const isMelee = MELEE_CLASSES.includes(rivenClassKey);

	// The ingredients are named like the Riven type's own traits. One it cannot roll (archguns have no Damage to
	// Infested, though they can be spliced into Damage to Techrot) is named as the other types name it.
	const findStat = (ingredient: Ingredient): StatDef | undefined => {
		const tag = typeof ingredient === 'string' ? ingredient : ingredient[isMelee ? 'melee' : 'ranged'];
		return stats.find(stat => stat.tag === tag)
			?? RIVEN_CLASSES.flatMap(rivenClass => getRivenStats(rivenClass.key, exportUpgrades)).find(stat => stat.tag === tag);
	};

	return groupStats(stats.filter(stat => stat.spliced))
		.map(group => ({
			id: group.id,
			traits: group.stats
				.map(spliced => ({
					spliced,
					ingredients: (SPLICE_RECIPES[spliced.tag] ?? []).flatMap((pair): Array<readonly [StatDef, StatDef]> => {
						const first = findStat(pair[0]);
						const second = findStat(pair[1]);
						return first && second ? [[first, second]] : [];
					}),
				}))
				// A spliced trait that is new to the game has no recipe here yet, which leaves it out rather than the table empty
				.filter(trait => trait.ingredients.length > 0),
		}))
		.filter(group => group.traits.length > 0);
}
