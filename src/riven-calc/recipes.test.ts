import {describe, expect, test} from 'vitest';
import {loadExportJson} from '../../test/helpers/api-mocks';
import {
	ARCHGUN,
	MELEE,
	RIFLE,
	RIVEN_CLASSES,
	SHOTGUN,
	ZAW,
} from './data.js';
import {getSpliceRecipes} from './recipes.js';
import {getRivenStats} from './stats.js';

const exportUpgrades = loadExportJson('ExportUpgrades.json');

function describeRecipes(rivenClassKey: string): string[] {
	return getSpliceRecipes(rivenClassKey, exportUpgrades)
		.flatMap(group => group.traits)
		.flatMap(trait => trait.ingredients.map(pair => `${trait.spliced.tag}: ${pair[0].tag} + ${pair[1].tag}`));
}

describe('getSpliceRecipes', () => {
	test('lists both ways to make a spliced trait that has two', () => {
		expect(describeRecipes(RIFLE)).toEqual(expect.arrayContaining([
			'SplicedAmmoEfficiency: WeaponClipMaxMod + WeaponReloadSpeedMod',
			'SplicedAmmoEfficiency: WeaponRecoilReductionMod + WeaponAmmoMaxMod',
		]));
	});

	test('lists a rifle\'s 18 and a melee weapon\'s 14 recipes', () => {
		expect(describeRecipes(RIFLE)).toHaveLength(18);
		expect(describeRecipes(MELEE)).toHaveLength(14);
	});

	test('lists only the recipes for spliced traits the Riven type can roll', () => {
		expect(describeRecipes(RIFLE).join(',')).not.toContain('SplicedSlamDamage');
		expect(describeRecipes(MELEE).join(',')).not.toContain('SplicedWeakpointDamage');
		expect(describeRecipes(ARCHGUN).join(',')).not.toContain('SplicedReloadWhileHolstered');
		expect(describeRecipes(ARCHGUN)).toContain('SplicedAmmoEfficiency: WeaponClipMaxMod + WeaponReloadSpeedMod');
	});

	test('uses the melee versions of Damage and Attack Speed for melee weapons', () => {
		expect(describeRecipes(MELEE)).toContain('SplicedSlamDamage: WeaponMeleeDamageMod + WeaponFireRateMod');
		expect(describeRecipes(ZAW)).toContain('SplicedStatusDamage: WeaponMeleeDamageMod + WeaponStunChanceMod');
		expect(describeRecipes(SHOTGUN)).toContain('SplicedStatusDamage: WeaponDamageAmountMod + WeaponStunChanceMod');
		expect(describeRecipes(MELEE)).toContain('SplicedOrokinDamage: WeaponMeleeFactionDamageCorpus + WeaponMeleeFactionDamageGrineer');
	});

	test('names an ingredient as the Riven type does, so a melee weapon\'s Fire Rate is Attack Speed', () => {
		const slam = getSpliceRecipes(MELEE, exportUpgrades)
			.flatMap(group => group.traits)
			.find(trait => trait.spliced.tag === 'SplicedSlamDamage')!;
		expect(slam.ingredients[0][1].labelKey).toBe('/Lotus/Language/Upgrades/WeaponMeleeAttackSpeed');
	});

	test('lists a recipe even if the Riven type cannot roll its ingredient', () => {
		// Archguns can be spliced into Damage to Techrot, though the export gives them no Damage to Infested
		expect(getRivenStats(ARCHGUN, exportUpgrades).some(stat => stat.tag === 'WeaponFactionDamageInfested')).toBe(false);
		expect(describeRecipes(ARCHGUN)).toContain('SplicedTechrotDamage: WeaponFactionDamageCorpus + WeaponFactionDamageInfested');
	});

	test('leaves out a spliced trait it knows no recipe for, rather than failing', () => {
		// Without the export, none of the ingredients can be found
		expect(getSpliceRecipes(RIFLE, {})).toEqual([]);
	});

	test.each(RIVEN_CLASSES.map(rivenClass => rivenClass.key))('%s: every spliced trait it can roll has a recipe', rivenClassKey => {
		const traits = getSpliceRecipes(rivenClassKey, exportUpgrades).flatMap(group => group.traits);
		const rollable = getRivenStats(rivenClassKey, exportUpgrades).filter(stat => stat.spliced).map(stat => stat.tag);

		expect(traits.map(trait => trait.spliced.tag).toSorted()).toEqual(rollable.toSorted());
		expect(traits.every(trait => trait.ingredients.length > 0)).toBe(true);
	});
});
