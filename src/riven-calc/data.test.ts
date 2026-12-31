/**
 Unit tests for the table in src/riven-calc/data.ts.

 Their numbers come from the wiki, so these guard against typos.
 */
import {describe, expect, test} from 'vitest';
import {
	ARCHGUN,
	KITGUN,
	MELEE,
	PISTOL,
	RIFLE,
	RIVEN_CLASSES,
	SHOTGUN,
	ZAW,
} from './data.js';

describe('RIVEN_CLASSES', () => {
	test('has the seven Riven types, each with a unique key', () => {
		expect(RIVEN_CLASSES.map(rivenClass => rivenClass.label)).toEqual([
			'Archgun', 'Kitgun', 'Melee', 'Pistol', 'Rifle', 'Shotgun', 'Zaw',
		]);
		expect(new Set(RIVEN_CLASSES.map(rivenClass => rivenClass.key)).size).toBe(7);
	});
});
