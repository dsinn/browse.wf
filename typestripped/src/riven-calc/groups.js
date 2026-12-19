export const OTHER_GROUP_ID = 'other';
/*
 * Spliced traits are placed by the base traits they are made from (the Warframe Wiki's splicing table), usually just
 * before the earliest of them, and are shown in a card of their own in this order. Status Damage (Damage + Status Chance)
 * is the exception: it follows Weak Point Critical Chance so that it stays in Offence.
 */
export const GROUP_DEFINITIONS = [
    {
        id: 'offence',
        label: 'Offence',
        tags: [
            'WeaponMeleeSlamDamageMod',
            'WeaponWeakpointDamage',
            'WeaponDamageAmountMod',
            'WeaponMeleeDamageMod',
            'WeaponWeakpointCriticalChance',
            'WeaponStatusDamage',
            'WeaponCritChanceMod',
            'WeaponCritDamageMod',
            'SlideAttackCritChanceMod',
            'WeaponFireIterationsMod',
            'WeaponMeleeParryAngleMod',
            'WeaponFireRateMod',
            'WeaponMeleeFinisherDamageMod',
        ],
    },
    {
        id: 'melee',
        label: 'Melee only',
        tags: [
            'WeaponMeleeRangeIncMod',
            'WeaponMeleeComboInitialBonusMod',
            'WeaponMeleeHeavyAttackChargeMod',
            'WeaponMeleeHeavyAttackDamageMod',
            'WeaponMeleeComboEfficiencyMod',
            'ComboDurationMod',
            'WeaponMeleeComboBonusOnHitMod',
            'WeaponMeleeComboPointsOnHitMod',
        ],
    },
    {
        id: 'status',
        label: 'Status',
        tags: ['WeaponStunChanceMod', 'WeaponProcTimeMod'],
    },
    {
        id: 'elemental',
        label: 'Elemental damage',
        // Heat, Cold, Electricity, Toxin: the community's usual order
        tags: [
            'WeaponBlastDamageMod',
            'WeaponRadiationDamageMod',
            'WeaponGasDamageMod',
            'WeaponFireDamageMod',
            'WeaponMagneticDamageMod',
            'WeaponViralDamageMod',
            'WeaponFreezeDamageMod',
            'WeaponCorrosiveDamageMod',
            'WeaponElectricityDamageMod',
            'WeaponToxinDamageMod',
        ],
    },
    {
        id: 'physical',
        label: 'Physical damage',
        // Impact, Puncture, Slash
        tags: ['WeaponImpactDamageMod', 'WeaponArmorPiercingDamageMod', 'WeaponSlashDamageMod'],
    },
    {
        id: 'faction',
        label: 'Faction damage',
        tags: [
            'WeaponFactionDamageOrokin',
            'WeaponFactionDamageTechrot',
            'WeaponFactionDamageCorpus',
            'WeaponMeleeFactionDamageCorpus',
            'WeaponFactionDamageScaldra',
            'WeaponFactionDamageGrineer',
            'WeaponMeleeFactionDamageGrineer',
            'WeaponFactionDamageInfested',
            'WeaponMeleeFactionDamageInfested',
        ],
    },
    {
        id: 'ammo',
        label: 'Ammo and reload',
        // Magazine Capacity and Ammo Maximum are next to each other, as are the two numbers they change in the mission UI
        tags: [
            'WeaponAmmoEfficiency',
            'WeaponReloadSpeedMod',
            'WeaponClipMaxMod',
            'WeaponMagazineReloadHolstered',
            'WeaponAmmoMaxMod',
        ],
    },
    {
        id: 'handling',
        label: 'Handling',
        tags: [
            'WeaponProjectileSpeedMod',
            'WeaponPunctureDepthMod',
            'WeaponRecoilReductionMod',
            'WeaponZoomFovMod',
        ],
    },
];
/**
Removes the stats with the given tags from the pool and returns them, in tag order. Tags with no remaining stat are skipped.
*/
function takeStats(remaining, tags) {
    const taken = [];
    for (const tag of tags) {
        const stat = remaining.get(tag);
        if (!stat) {
            continue;
        }
        taken.push(stat);
        remaining.delete(tag);
    }
    return taken;
}
/**
Sorts the stats into ordered groups, leaving out groups that have none of them.
*/
export function groupStats(stats) {
    const remaining = new Map(stats.map(stat => [stat.tag, stat]));
    const groups = [];
    for (const definition of GROUP_DEFINITIONS) {
        const members = takeStats(remaining, definition.tags);
        if (members.length > 0) {
            groups.push({ id: definition.id, label: definition.label, stats: members });
        }
    }
    if (remaining.size > 0) {
        groups.push({ id: OTHER_GROUP_ID, label: 'Other', stats: remaining.values().toArray() });
    }
    return groups;
}
//# sourceMappingURL=groups.js.map