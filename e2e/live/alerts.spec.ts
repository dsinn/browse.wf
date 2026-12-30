import {test, expect} from '@playwright/test';
import {setupMockRoutes} from '../helpers/api-mocks';
import dictionary from '../../test/__mocks__/dicts/en.json' with {type: 'json'};

// Matches worldState-alerts.json's "Time" field (2026-01-11 13:40:00 UTC).
// Alerts expire at +5s (Alpha), +100s (Beta), +200s (Gamma) relative to this timestamp.
const ALERTS_FROZEN_TIMESTAMP = 1_768_140_000_000;

test('alerts missing from public exports render alongside known alerts', async ({page}) => {
	await setupMockRoutes(page, {
		worldStateFile: 'worldState-alerts.json',
		frozenTime: ALERTS_FROZEN_TIMESTAMP,
		modifyWorldState(worldState) {
			Object.assign(worldState.Alerts[0].MissionInfo, {
				location: 'TauNode124',
				missionType: 'MT_SURVIVAL',
				faction: 'FC_TAU_SENTIENT',
				minEnemyLevel: 70,
				maxEnemyLevel: 75,
				missionReward: {
					credits: 10_000,
					countedItems: [
						{ItemType: '/Lotus/Types/Gameplay/TauFornax/Resources/TauFornaxDogTagAce', ItemCount: 1},
						{ItemType: '/Lotus/Types/Gameplay/TauFornax/Resources/TauFornaxResourceChips', ItemCount: 20_000},
					],
				},
			});
			Object.assign(worldState.Alerts[1].MissionInfo, {
				location: 'FutureNode1',
				missionType: 'MT_NEW_MISSION',
				faction: 'FC_NEW_FACTION',
			});
		},
	});
	await page.goto('/live');
	const blocks = page.locator('#alerts-body .card-block');
	await expect(blocks).toHaveCount(3);
	const tau = blocks.filter({hasText: 'Fornax Drowners'});
	await expect(tau).toContainText('Survival - Fornax Drowners (70-75) @ Fornax, Tau');
	await expect(tau.locator('abbr')).toHaveAttribute('data-bs-title', 'Fornax');
	await expect(tau.locator('.alert-rewards')).toHaveText('1X Fornax Alliance Ace Card, 20000X Chips, 10,000 Credits');
	const unknown = blocks.filter({hasText: 'FutureNode1'});
	await expect(unknown).toContainText('New Mission - New Faction');
	await expect(unknown.locator('abbr')).toHaveCount(0);
});

test('unknown alert overrides on a known node use the alert identifiers and warn', async ({page}) => {
	const warnings: string[] = [];
	page.on('console', message => {
		if (message.type() === 'warning') {
			warnings.push(message.text());
		}
	});
	await setupMockRoutes(page, {
		worldStateFile: 'worldState-alerts.json',
		frozenTime: ALERTS_FROZEN_TIMESTAMP,
		modifyWorldState(worldState) {
			Object.assign(worldState.Alerts[0].MissionInfo, {
				missionType: 'MT_NEW_MISSION',
				faction: 'FC_NEW_FACTION',
			});
		},
	});
	await page.goto('/live');
	const block = page.locator('#alerts-body .card-block').filter({hasText: 'New Mission - New Faction'});
	await expect(block.locator('abbr')).toBeVisible();
	expect(warnings).toContainEqual(expect.stringContaining('MT_NEW_MISSION'));
});

test('Defense alert with maxWaveNum displays a waves tooltip on hover', async ({page}) => {
	await setupMockRoutes(page, {
		worldStateFile: 'worldState-alerts.json',
		freezeTime: false,
		modifyWorldState(worldState) {
			Object.assign(worldState.Alerts[0].MissionInfo, {missionType: 'MT_DEFENSE', maxWaveNum: 6});
		},
	});
	await page.clock.setFixedTime(ALERTS_FROZEN_TIMESTAMP);
	await page.goto('/live');
	const mission = page.locator('#alerts-body .card-block b abbr').filter({hasText: 'Defense'});
	await expect(mission).toHaveCount(1);
	await expect(mission).toHaveText('Defense');
	await expect(mission).toHaveAttribute('data-bs-title', 'Waves: 6');
	await mission.hover();
	await expect(page.locator('.tooltip').filter({hasText: 'Waves: 6'})).toBeVisible();
});

test('Gift of the Lotus icon appears after the node, before the quest lock, with a translated tooltip', async ({page}) => {
	const descText = '/Lotus/Language/Alerts/LotusGiftDesc';
	const translation = 'A translated gift description';
	await setupMockRoutes(page, {
		worldStateFile: 'worldState-alerts.json',
		freezeTime: false,
		modifyWorldState(worldState) {
			worldState.Alerts[0].MissionInfo.descText = descText;
			worldState.Alerts[0].MissionInfo.questReq = '/Lotus/Types/Keys/JadeShadows/JadeShadowQuestKeyChain';
		},
	});
	await page.route('**/oracle.browse.wf/dicts/en.json*', route => {
		void route.fulfill({json: {...dictionary, [descText]: translation}});
	});
	await page.clock.setFixedTime(ALERTS_FROZEN_TIMESTAMP);
	await page.goto('/live');
	const gift = page.locator('#alerts-body .text-nowrap .alert-description-icon');
	await expect(gift).toHaveText('🎁');
	await expect(page.locator('#alerts-body .alert-description-icon + .alert-quest-lock')).toBeVisible();
	await gift.hover();
	await expect(page.locator('.tooltip').filter({hasText: translation})).toBeVisible();
});

test.describe('Live Page - Alerts Card', () => {
	test.beforeEach(async ({page}) => {
		await setupMockRoutes(page, {worldStateFile: 'worldState-alerts.json', frozenTime: ALERTS_FROZEN_TIMESTAMP});
		await page.goto('/live');
		await page.waitForSelector('#alerts-body .card-block', {timeout: 10_000});
	});

	test('alert location has tileset tooltip', async ({page}) => {
		const blocks = page.locator('#alerts-body .card-block');
		const count = await blocks.count();
		expect(count).toBeGreaterThan(0);

		for (let i = 0; i < count; i++) {
			const abbr = blocks.nth(i).locator('abbr[data-bs-toggle="tooltip"]');
			await expect(abbr).toBeVisible();
			const title = await abbr.getAttribute('data-bs-title');
			expect(title).toBeTruthy();

			// Hovering must actually surface the tooltip popup — asserting only the data-bs-title
			// attribute would pass even if the live Bootstrap Tooltip instance was destroyed by a
			// later innerHTML+= reparse of an ancestor element.
			await abbr.hover();
			await expect(page.locator('.tooltip').filter({hasText: title!})).toBeVisible();
			await page.mouse.move(0, 0);
		}
	});

	test('alerts are sorted by ascending expiry', async ({page}) => {
		const blocks = page.locator('#alerts-body .card-block');
		await expect(blocks).toHaveCount(3);

		const expiries = await blocks.locator('.badge[data-expiry]').all();
		const values = await Promise.all(expiries.map(async badge => Number(await badge.getAttribute('data-expiry'))));

		expect(values).toEqual([...values].sort((a, b) => a - b));
	});

	test('credits-only reward is a single line without stray delimiters', async ({page}) => {
		const rewardLines = page.locator('#alerts-body .alert-rewards');
		await expect(rewardLines).toHaveCount(3);
		for (const line of await rewardLines.all()) {
			await expect(line).toHaveText(/^[\d,]+ Credits$/u);
		}
	});

	test('expired alert stays with an Expired badge until worldState stops listing it', async ({page}) => {
		await expect(page.locator('#alerts-body .card-block')).toHaveCount(3);

		// Alpha expires at +5s; jump the frozen clock past that without reloading or re-polling worldState.
		await page.clock.fastForward(10_000);

		const badges = page.locator('#alerts-body .card-block .badge[data-expiry]');
		await expect(page.locator('#alerts-body .card-block')).toHaveCount(3);
		await expect(badges.first()).toHaveText('Expired');
		await expect(badges.nth(1)).not.toHaveText('Expired');
	});
});

test.describe('Live Page - Alerts Card rewards', () => {
	// Matches worldState-alerts-moonflesh.json's "Time" field (all five alerts are active)
	const MULTI_REWARD_FROZEN_TIMESTAMP = 1_793_503_000_000;

	test.beforeEach(async ({page}) => {
		await setupMockRoutes(page, {worldStateFile: 'worldState-alerts-moonflesh.json', frozenTime: MULTI_REWARD_FROZEN_TIMESTAMP});
		// Plain items (as opposed to the fallback-named Moonflesh) so the lists have mixed kinds
		for (const [itemPath, name] of [
			['Types/Items/MiscItems/Kuva', 'Kuva'],
			['Upgrades/Mods/Randomized/RawRifleRandomMod', 'Rifle Riven Mod'],
		]) {
			await page.route(`**/browse.wf/Lotus/${itemPath}`, route => {
				void route.fulfill({status: 200, contentType: 'application/json', body: JSON.stringify({name})});
			});
		}

		await page.goto('/live');
		await page.waitForSelector('#alerts-body .card-block', {timeout: 10_000});
	});

	test('rewards are a single comma-delimited line with Credits last', async ({page}) => {
		const rewardLines = page.locator('#alerts-body .alert-rewards');
		// Alerts are sorted by ascending expiry
		await expect(rewardLines).toHaveText([
			'50X Moonflesh, 17,000 Credits',
			'50X Moonflesh, 17,000 Credits',
			'50X Moonflesh, 17,000 Credits',
			'Rifle Riven Mod, 10,000 Credits', // Items
			'500000X Kuva, 10,000 Credits', // Counted items
		]);
	});
});

test.describe('Live Page - Alerts Card mission requirements', () => {
	test.beforeEach(async ({page}) => {
		await setupMockRoutes(page, {
			worldStateFile: 'worldState-alerts.json',
			frozenTime: ALERTS_FROZEN_TIMESTAMP,
			modifyWorldState(worldState) {
				// One alert with every requirement, so all its icons render together
				Object.assign(worldState.Alerts[0].MissionInfo, {
					questReq: '/Lotus/Types/Keys/JadeShadows/JadeShadowQuestKeyChain',
					archwingRequired: true,
					nightmare: true,
				});
			},
		});
		await page.route('**/browse.wf/Lotus/Types/Keys/JadeShadows/JadeShadowQuestKeyChain', route => {
			void route.fulfill({status: 200, contentType: 'application/json', body: JSON.stringify({name: 'Jade Shadows'})});
		});
		await page.goto('/live');
		await page.waitForSelector('#alerts-body .card-block', {timeout: 10_000});
	});

	test('alert with every requirement shows all of their icons', async ({page}) => {
		const alert = page.locator('#alerts-body .card-block').filter({has: page.getByRole('img', {name: 'Archwing'})});
		await expect(alert).toHaveCount(1);

		for (const name of ['Archwing', 'Nightmare', 'Requires quest: Jade Shadows']) {
			await alert.getByRole('img', {name}).hover();
			await expect(page.locator('.tooltip').filter({hasText: name})).toBeVisible();
		}
	});
});
