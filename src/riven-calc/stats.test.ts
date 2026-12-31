/**
 Unit tests for src/riven-calc/stats.ts, using the real ExportUpgrades from warframe-public-export-plus.
 */
import {describe, expect, test} from 'vitest';
import {loadExportJson} from '../../test/helpers/api-mocks';
import {
	ARCHGUN,
	MELEE,
	PHYSICAL_DAMAGE_BY_STAT_TAG,
	RIFLE,
	RIVEN_CLASSES,
} from './data.js';
import {getDisplayRange, type Layout} from './formula.js';
import {getRivenStats} from './stats.js';

const exportUpgrades = loadExportJson('ExportUpgrades.json');

function find(rivenClassKey: string, tag: string) {
	return getRivenStats(rivenClassKey, exportUpgrades).find(stat => stat.tag === tag);
}

describe('getRivenStats', () => {
	test.each(RIVEN_CLASSES)('uses the Tau physical damage ranges for $label buffs and curses', ({key}) => {
		const physicalStats = getRivenStats(key, exportUpgrades).filter(stat => Object.hasOwn(PHYSICAL_DAMAGE_BY_STAT_TAG, stat.tag));
		const layout: Layout = {buffs: 3, curses: 1};
		expect(physicalStats).toHaveLength(3);
		for (const stat of physicalStats) {
			expect(getDisplayRange(stat, {rank: 8, layout, kind: 'buff'}), stat.tag).toEqual({min: 182.3, max: 222.8});
			expect(getDisplayRange(stat, {rank: 8, layout, kind: 'curse'}), stat.tag).toEqual({min: -145.8, max: -178.2});
		}
	});

	test('includes every stat in the export', () => {
		for (const rivenClassKey of [ARCHGUN, MELEE, RIFLE]) {
			const tags = new Set(getRivenStats(rivenClassKey, exportUpgrades).map(stat => stat.tag));
			for (const entry of exportUpgrades['/Lotus/Upgrades/Mods/Randomized/' + rivenClassKey].upgradeEntries) {
				expect(tags.has(entry.tag), entry.tag).toBe(true);
			}
		}
	});

	test('marks the spliced traits, and only those, as spliced', () => {
		const spliced = getRivenStats(RIFLE, exportUpgrades).filter(stat => stat.spliced);
		expect(spliced).toHaveLength(14);
		expect(spliced.map(stat => stat.tag)).toContain('WeaponWeakpointDamage');
		expect(find(RIFLE, 'WeaponZoomFovMod')?.spliced).toBe(false);
	});

	test('rifles roll Weak Point traits and melee weapons roll Slam Damage, but not the other way round', () => {
		expect(find(RIFLE, 'WeaponWeakpointDamage')).toBeDefined();
		expect(find(RIFLE, 'WeaponMeleeSlamDamageMod')).toBeUndefined();
		expect(find(MELEE, 'WeaponMeleeSlamDamageMod')).toBeDefined();
		expect(find(MELEE, 'WeaponWeakpointDamage')).toBeUndefined();
	});

	test('archguns cannot roll Reload While Holstered', () => {
		expect(find(ARCHGUN, 'WeaponMagazineReloadHolstered')).toBeUndefined();
	});

	test('offers nothing for an unknown class', () => {
		expect(getRivenStats('NotARivenClass', exportUpgrades)).toEqual([]);
	});
});

describe('display kinds', () => {
	test.each([
		['WeaponFactionDamageGrineer', 'multiplier'],
		['WeaponFactionDamageCorpus', 'multiplier'],
		['WeaponDamageAmountMod', 'percent'],
		['WeaponCritChanceMod', 'percent'],
	])('%s is shown as %s', (tag, expected) => {
		expect(find(RIFLE, tag)?.displayKind).toBe(expected);
	});

	test('Punch Through is a plain quantity in metres', () => {
		expect(find(RIFLE, 'WeaponPunctureDepthMod')?.displayKind).toBe('decimal');
	});

	test.each([
		'ComboDurationMod',
		'WeaponMeleeComboInitialBonusMod',
		'WeaponMeleeRangeIncMod',
	])('%s is a plain quantity', tag => {
		expect(find(MELEE, tag)?.displayKind).toBe('decimal');
	});

	test('melee faction damage is a multiplier', () => {
		expect(find(MELEE, 'WeaponMeleeFactionDamageGrineer')?.displayKind).toBe('multiplier');
	});
});

describe('which traits can be positive or negative', () => {
	test('elemental damage and Punch Through cannot be negative', () => {
		for (const tag of ['WeaponFireDamageMod', 'WeaponToxinDamageMod', 'WeaponPunctureDepthMod']) {
			expect(find(RIFLE, tag), tag).toMatchObject({canBeBuff: true, canBeCurse: false});
		}
	});

	test('Chance to Gain Combo Count is negative-only, and shown reversed', () => {
		expect(find(MELEE, 'WeaponMeleeComboPointsOnHitMod')).toMatchObject({
			canBeBuff: false,
			canBeCurse: true,
			reverseDisplay: true,
		});
	});

	test('Initial Combo is positive-only', () => {
		expect(find(MELEE, 'WeaponMeleeComboInitialBonusMod')).toMatchObject({canBeBuff: true, canBeCurse: false});
	});

	test('Weapon Recoil has a negative base value', () => {
		expect(find(RIFLE, 'WeaponRecoilReductionMod')?.baseValue).toBeLessThan(0);
	});
});
