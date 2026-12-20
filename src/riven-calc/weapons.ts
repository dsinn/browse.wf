import {
	KITGUN,
	PHYSICAL_DAMAGE_BY_STAT_TAG,
	RIVEN_CLASSES,
	ZAW,
} from './data.js';

export type RivenUnrollables = Readonly<Record<string, readonly string[]>>;

export type WeaponOption = {
	/**
	Name shown in the weapon picker.
	*/
	label: string;
	uniqueName: string;
	/**
	Key of the Riven class (see ./data.ts) that the weapon takes.
	*/
	rivenClassKey: string;
	/**
	 Whether the weapon is a variant (Prime, Vandal, Wraith, Prisma, ...) of another weapon in the list. Variants
	 take the same Riven as their base weapon, so the picker suggests only the base, but a variant's name is
	 still understood (e.g. in links).
	 */
	isVariant: boolean;
	unrollablePhysicalStats?: readonly string[];
};

const UPGRADES_PREFIX = '/Lotus/Upgrades/Mods/Randomized/';

/**
 Finds which Riven class a weapon takes, following `parentName` up the weapon's inheritance chain so that
 variants (e.g. Prisma, Wraith, and shotgun-like weapons such as the Convectrix) resolve like their parent.
 */
export function getCompatibleRivenClass(
	weaponType: string,
	exportWeapons: Record<string, any>,
	exportUpgrades: Record<string, any>,
): string | undefined {
	let currentType: string | undefined = weaponType;
	while (currentType) {
		for (const rivenClass of RIVEN_CLASSES) {
			const compatibleItems: string[] | undefined = exportUpgrades[UPGRADES_PREFIX + rivenClass.key]?.compatibleItems;
			if (compatibleItems?.includes(currentType)) {
				return rivenClass.key;
			}
		}

		currentType = exportWeapons[currentType]?.parentName;
	}

	return undefined;
}

/**
 Every weapon the picker understands. Riven dispositions are retired, so the only thing a weapon decides is its
 class (and which damage types it can roll), and kitgun chambers and zaw strikes need no per-variant entries.
 */
export function buildWeaponOptions(
	exportWeapons: Record<string, any>,
	exportUpgrades: Record<string, any>,
	dict: Record<string, string>,
	rivenUnrollables: RivenUnrollables = {},
): WeaponOption[] {
	const options: WeaponOption[] = [];
	for (const [uniqueName, weapon] of Object.entries(exportWeapons)) {
		let rivenClassKey: string | undefined;
		if (weapon.partType === 'LWPT_GUN_BARREL') {
			// Kitgun chamber
			rivenClassKey = KITGUN;
		} else if (weapon.totalDamage === 0) {
			// Zaw strike, but not its PvP variants
			if (weapon.omegaAttenuation !== 1 && !weapon.excludeFromCodex) {
				rivenClassKey = ZAW;
			}
		} else {
			rivenClassKey = getCompatibleRivenClass(uniqueName, exportWeapons, exportUpgrades);
		}

		if (rivenClassKey) {
			options.push({
				label: dict[weapon.name] ?? weapon.name, uniqueName, rivenClassKey, isVariant: false,
			});
		}
	}

	const uniqueNames = new Set(options.map(option => option.uniqueName));
	for (const option of options) {
		option.isVariant = uniqueNames.has(exportWeapons[option.uniqueName].parentName);
		// Restrictions can be keyed to an inheritance base that has no picker entry or weapon data.
		let family = option.uniqueName;
		let ancestor: string | undefined = option.uniqueName;
		while (ancestor && !Object.hasOwn(rivenUnrollables, ancestor)) {
			if (uniqueNames.has(ancestor)) {
				family = ancestor;
			}

			ancestor = exportWeapons[ancestor]?.parentName;
		}

		option.unrollablePhysicalStats = rivenUnrollables[ancestor ?? ''] ?? Object.entries(PHYSICAL_DAMAGE_BY_STAT_TAG)
			.filter(([, damageType]) => !canWeaponRollDamageType(exportWeapons[family], damageType))
			.map(([tag]) => tag);
	}

	return options;
}

const DAMAGE_TYPE_BY_STAT_TAG: Record<string, string> = {
	...PHYSICAL_DAMAGE_BY_STAT_TAG,
	WeaponElectricityDamageMod: 'DT_ELECTRICITY',
	WeaponFireDamageMod: 'DT_FIRE',
	WeaponFreezeDamageMod: 'DT_FREEZE',
	WeaponToxinDamageMod: 'DT_POISON',
};

function getTotalDamage(damageTable?: Record<string, number>): number {
	// The table also holds non-damage fields such as procChance.
	return Object.entries(damageTable ?? {})
		.filter(([key]) => key.startsWith('DT_'))
		.reduce((sum, [, damage]) => sum + damage, 0);
}

/**
 Estimates damage trait eligibility when no weapon-specific restriction is available. A damage type can qualify
 if it makes up 20% or more of the weapon's damage in any firing mode's direct attack, including charged
 alternate fire. When the projectile table has no damage, use the mode's impact table.

 The upstream calculator only checked the first attack mode. It read `weaponData.behaviors`, but ExportWeapons
 spells the key `behaviours`, so it never found any damage data. It treated every weapon as able to roll every
 damage type, and only its Projectile Speed warning ever appeared, even though its own test vectors
 (kept in `weapons.test.ts`) expect the damage types to be limited.
 */
export function canWeaponRollDamageType(weapon: Record<string, any>, damageType: string): boolean {
	let hasDamageData = false;
	for (const behaviour of weapon.behaviours ?? []) {
		let damageTable: Record<string, number> | undefined = behaviour.projectile?.attack;
		let totalDamage = getTotalDamage(damageTable);
		if (totalDamage <= 0) {
			damageTable = behaviour.impact;
			totalDamage = getTotalDamage(damageTable);
		}

		if (totalDamage <= 0) {
			continue;
		}

		hasDamageData = true;
		// Compare to one fifth without rounding the ratio down at the cutoff.
		if ((damageTable?.[damageType] ?? 0) * 5 >= totalDamage) {
			return true;
		}
	}

	return !hasDamageData;
}

/**
 Whether the weapon can currently roll the stat as a buff (or, if `isBuff` is false, as a curse).
 Unknown weapons can roll anything.
 */
export function canWeaponRollStat(
	weapon: Record<string, any> | undefined,
	tag: string,
	isBuff: boolean,
	unrollablePhysicalStats?: readonly string[],
): boolean {
	if (!weapon) {
		return true;
	}

	if (tag === 'WeaponProjectileSpeedMod' && weapon.compatibilityTags && !weapon.compatibilityTags.includes('PROJECTILE')) {
		return false;
	}

	const isPhysical = Object.hasOwn(PHYSICAL_DAMAGE_BY_STAT_TAG, tag);
	if (isPhysical && unrollablePhysicalStats) {
		return !unrollablePhysicalStats.includes(tag);
	}

	// Elemental damage can be rolled as a buff on any weapon; everything else needs the damage type
	const damageType = DAMAGE_TYPE_BY_STAT_TAG[tag];
	return !damageType || (isBuff && !isPhysical) || canWeaponRollDamageType(weapon, damageType);
}
