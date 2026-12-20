export type RivenClass = {
	/**
	Key of the class in ExportUpgrades, after /Lotus/Upgrades/Mods/Randomized/
	*/
	key: string;
	label: string;
};

export const ARCHGUN = 'LotusArchgunRandomModRare';
export const KITGUN = 'LotusModularPistolRandomModRare';
export const MELEE = 'PlayerMeleeWeaponRandomModRare';
export const PISTOL = 'LotusPistolRandomModRare';
export const RIFLE = 'LotusRifleRandomModRare';
export const SHOTGUN = 'LotusShotgunRandomModRare';
export const ZAW = 'LotusModularMeleeRandomModRare';

export const PHYSICAL_DAMAGE_BY_STAT_TAG: Readonly<Record<string, string>> = {
	WeaponImpactDamageMod: 'DT_IMPACT',
	WeaponArmorPiercingDamageMod: 'DT_PUNCTURE',
	WeaponSlashDamageMod: 'DT_SLASH',
};

/**
In the order they are listed in the class selector, which is also the order compatibility is checked in.
*/
export const RIVEN_CLASSES: readonly RivenClass[] = [
	{key: ARCHGUN, label: 'Archgun'},
	{key: KITGUN, label: 'Kitgun'},
	{key: MELEE, label: 'Melee'},
	{key: PISTOL, label: 'Pistol'},
	{key: RIFLE, label: 'Rifle'},
	{key: SHOTGUN, label: 'Shotgun'},
	{key: ZAW, label: 'Zaw'},
];

export const DEFAULT_RIVEN_CLASS = RIFLE;

/**
Keys of the Riven classes that are melee.
*/
export const MELEE_CLASSES = [MELEE, ZAW];
