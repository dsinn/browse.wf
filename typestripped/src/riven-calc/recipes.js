/**
 Which pairs of traits can be spliced into which spliced trait.

 Which Riven types can roll a spliced trait at all is in ./data.ts, so a type that cannot roll one is not shown its
 recipes either.
 */
import { MELEE_CLASSES, RIVEN_CLASSES } from './data.js';
import { groupStats } from './groups.js';
import { getRivenStats } from './stats.js';
const DAMAGE = { ranged: 'WeaponDamageAmountMod', melee: 'WeaponMeleeDamageMod' };
const CORPUS = { ranged: 'WeaponFactionDamageCorpus', melee: 'WeaponMeleeFactionDamageCorpus' };
const GRINEER = { ranged: 'WeaponFactionDamageGrineer', melee: 'WeaponMeleeFactionDamageGrineer' };
const INFESTED = { ranged: 'WeaponFactionDamageInfested', melee: 'WeaponMeleeFactionDamageInfested' };
const HEAT = 'WeaponFireDamageMod';
const COLD = 'WeaponFreezeDamageMod';
const ELECTRICITY = 'WeaponElectricityDamageMod';
const TOXIN = 'WeaponToxinDamageMod';
// Fire Rate on ranged weapons, Attack Speed on melee weapons
const SPEED = 'WeaponFireRateMod';
/**
The pairs of traits that make each spliced trait, by the spliced trait's tag.
*/
export const SPLICE_RECIPES = {
    WeaponWeakpointDamage: [[DAMAGE, 'WeaponZoomFovMod'], [DAMAGE, 'WeaponFireIterationsMod']],
    WeaponWeakpointCriticalChance: [['WeaponCritChanceMod', 'WeaponZoomFovMod'], ['WeaponCritChanceMod', 'WeaponFireIterationsMod']],
    WeaponAmmoEfficiency: [['WeaponClipMaxMod', 'WeaponReloadSpeedMod'], ['WeaponRecoilReductionMod', 'WeaponAmmoMaxMod']],
    WeaponMagazineReloadHolstered: [['WeaponAmmoMaxMod', 'WeaponReloadSpeedMod'], ['WeaponAmmoMaxMod', 'WeaponClipMaxMod']],
    WeaponMeleeHeavyAttackDamageMod: [['WeaponMeleeComboEfficiencyMod', 'WeaponMeleeComboBonusOnHitMod']],
    WeaponMeleeHeavyAttackChargeMod: [['WeaponMeleeComboEfficiencyMod', 'ComboDurationMod']],
    WeaponMeleeParryAngleMod: [[SPEED, 'WeaponMeleeRangeIncMod']],
    WeaponMeleeSlamDamageMod: [[DAMAGE, SPEED]],
    WeaponStatusDamage: [[DAMAGE, 'WeaponStunChanceMod']],
    WeaponBlastDamageMod: [[HEAT, COLD]],
    WeaponCorrosiveDamageMod: [[TOXIN, ELECTRICITY]],
    WeaponGasDamageMod: [[TOXIN, HEAT]],
    WeaponMagneticDamageMod: [[ELECTRICITY, COLD]],
    WeaponRadiationDamageMod: [[HEAT, ELECTRICITY]],
    WeaponViralDamageMod: [[TOXIN, COLD]],
    WeaponFactionDamageOrokin: [[CORPUS, GRINEER]],
    WeaponFactionDamageScaldra: [[INFESTED, GRINEER]],
    WeaponFactionDamageTechrot: [[CORPUS, INFESTED]],
};
/**
The recipes for the spliced traits that a Riven type can roll, in the groups and the order of the spliced traits on the page.
*/
export function getSpliceRecipes(rivenClassKey, exportUpgrades) {
    const stats = getRivenStats(rivenClassKey, exportUpgrades);
    const isMelee = MELEE_CLASSES.includes(rivenClassKey);
    // The ingredients are named like the Riven type's own traits. One it cannot roll (archguns have no Damage to
    // Infested, though they can be spliced into Damage to Techrot) is named as the other types name it.
    const findStat = (ingredient) => {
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
            ingredients: (SPLICE_RECIPES[spliced.tag] ?? []).flatMap((pair) => {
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
//# sourceMappingURL=recipes.js.map