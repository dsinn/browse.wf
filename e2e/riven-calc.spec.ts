import {test, expect, type Page} from '@playwright/test';
import {setupMockRoutes} from './helpers/api-mocks';
import {mockRivenCalcData} from './helpers/riven-calc-mocks';

/**
 E2E tests for the Riven calculator (/riven-calc).

 Only the journeys a user takes are covered here. The maths is covered by src/riven-calc/formula.test.ts and
 the wiring by src/riven-calc/index.test.ts, both of which run much faster and in far greater detail.
 */

const MELEE = 'PlayerMeleeWeaponRandomModRare';
const SHOTGUN = 'LotusShotgunRandomModRare';

async function openCalculator(page: Page, hash = ''): Promise<void> {
	await setupMockRoutes(page, {freezeTime: false});
	await mockRivenCalcData(page);
	await page.goto('/riven-calc' + hash);
	await expect(page.locator('[data-riven-section="buffs"] .riven-stat').first()).toBeVisible({timeout: 15_000});
}

function statRow(page: Page, section: 'buffs' | 'spliced' | 'curses', tag: string) {
	return page.locator(`[data-riven-section="${section}"] [data-stat-tag="${tag}"]`);
}

test.describe('Riven calculator (/riven-calc)', () => {
	test.beforeEach(async ({page}) => {
		await openCalculator(page);
	});

	test('starts the number box and its spinner at the middle of the range, without grading', async ({page}) => {
		const damage = statRow(page, 'buffs', 'WeaponDamageAmountMod');
		const box = damage.locator('.riven-grade-input');
		const reset = damage.getByRole('button', {name: /Reset/u});

		await expect(box).toHaveValue(/^185\.[67]\d?$/u);
		await expect(damage.locator('.riven-grade-result')).toHaveText('');
		await expect(reset).toBeDisabled();

		await box.focus();
		await page.keyboard.press('ArrowUp');

		// One small step up from the middle, rather than the lowest value or a whole number
		await expect(box).toHaveValue(/^185\.[789]\d?$/u);
		await expect(damage.locator('.riven-grade-result')).toHaveText(/^[A-Z][+-]? \(\d+\.\d{2}x\)$/u);
		await expect(reset).toBeEnabled();
	});

	test('is reachable from the navbar, which marks it as the current page', async ({page}) => {
		await expect(page.locator('.navbar .nav-link.active')).toHaveText('Riven Calculator');
		await expect(page.locator('.navbar a.nav-link', {hasText: 'Riven Calculator'})).toHaveAttribute('href', /\/riven-calc/u);
	});

	test('picking a weapon switches to its Riven type, its traits and its splicer recipes', async ({page}) => {
		await expect(statRow(page, 'spliced', 'WeaponWeakpointDamage')).toBeVisible();
		await expect(page.getByRole('cell', {name: 'Weak Point Damage', exact: true})).toBeVisible();

		await page.locator('#weapon-name').fill('Skana');
		await page.locator('#weapon-name').blur();

		await expect(page.locator('#riven-class')).toHaveValue(MELEE);
		await expect(statRow(page, 'spliced', 'WeaponMeleeSlamDamageMod')).toBeVisible();
		await expect(statRow(page, 'spliced', 'WeaponWeakpointDamage')).toHaveCount(0);
		await expect(page.getByRole('cell', {name: 'Slam Attack Damage', exact: true})).toBeVisible();
		await expect(page.getByRole('cell', {name: 'Weak Point Damage', exact: true})).toHaveCount(0);
	});

	test('highlights what a spliced trait is made from while it is hovered, unless the switch is off', async ({page}) => {
		const ammoEfficiency = statRow(page, 'spliced', 'WeaponAmmoEfficiency');
		const recipeCell = page.getByRole('cell', {name: 'Weapon Recoil', exact: true});

		await ammoEfficiency.hover();
		await expect(recipeCell).toHaveClass(/riven-highlight/u);

		await page.getByRole('switch', {name: 'Highlight spliced traits and recipes on hover'}).uncheck();
		await expect(recipeCell).not.toHaveClass(/riven-highlight/u);

		await ammoEfficiency.hover();
		await expect(ammoEfficiency).not.toHaveClass(/riven-highlight/u);
	});

	test('grades the value on a Riven', async ({page}) => {
		const damage = statRow(page, 'buffs', 'WeaponDamageAmountMod');

		await damage.locator('.riven-grade-input').fill('204.2');
		await expect(damage.locator('.riven-grade-result')).toHaveText('S (1.10x)');

		await damage.locator('.riven-grade-input').fill('167.1');
		await expect(damage.locator('.riven-grade-result')).toHaveText('F (0.90x)');
	});

	test('grades Fulmin Impact and applies weapon-specific IPS restrictions', async ({page}) => {
		await page.locator('#weapon-name').fill('Fulmin');
		await page.locator('#weapon-name').blur();
		const impact = statRow(page, 'buffs', 'WeaponImpactDamageMod');
		await expect(impact.locator('.riven-grade-bounds span')).toHaveText(['182.3', '222.8']);
		await impact.locator('.riven-grade-input').fill('196');
		await expect(impact.locator('.riven-grade-result')).toHaveText('B- (0.97x)');

		await page.locator('#weapon-name').fill('Mandonel');
		await page.locator('#weapon-name').blur();
		await expect(impact).toContainText('Unrollable for Mandonel');
	});

	test('grades with the slider, which stays in sync with the number box', async ({page}) => {
		const damage = statRow(page, 'buffs', 'WeaponDamageAmountMod');
		const slider = damage.locator('.riven-grade-slider');
		const box = damage.locator('.riven-grade-input');
		const grade = damage.locator('.riven-grade-result');
		const middle = await slider.inputValue();

		await slider.click();
		await expect(box).toHaveValue(middle);
		await expect(grade).toHaveText('B (1.00x)');

		await slider.focus();
		await page.keyboard.press('End');
		await expect(box).toHaveValue('204.2');
		await expect(grade).toHaveText('S (1.10x)');

		await box.fill('185.1');
		await expect(slider).toHaveValue('185.1');
		await expect(grade).toHaveText('B (1.00x)');

		await slider.focus();
		await page.keyboard.press('Home');
		await expect(box).toHaveValue('167.1');
		await expect(grade).toHaveText('F (0.90x)');
	});

	test('the reset button puts the slider and the box in the middle and removes the grade', async ({page}) => {
		const damage = statRow(page, 'buffs', 'WeaponDamageAmountMod');
		const crit = statRow(page, 'buffs', 'WeaponCritChanceMod');

		await crit.locator('.riven-grade-input').fill('150');
		await damage.locator('.riven-grade-slider').focus();
		await page.keyboard.press('End');
		await expect(damage.locator('.riven-grade-result')).toHaveText('S (1.10x)');

		await damage.getByRole('button', {name: /Reset/u}).click();

		await expect(damage.locator('.riven-grade-input')).toHaveValue(/^185\.[67]\d?$/u);
		await expect(damage.locator('.riven-grade-slider')).toHaveValue(/^185\.[67]\d?$/u);
		await expect(damage.locator('.riven-grade-result')).toBeEmpty();
		// Other traits are left alone
		await expect(crit.locator('.riven-grade-input')).toHaveValue('150');
	});

	// Each card's Reset all button is found by the card's title, which also checks that the card is titled so
	const CARDS = [
		{title: 'Base buffs', section: 'buffs', tag: 'WeaponDamageAmountMod'},
		{title: 'Curses', section: 'curses', tag: 'WeaponCritChanceMod'},
		{title: 'Spliced traits', section: 'spliced', tag: 'WeaponWeakpointDamage'},
	] as const;

	async function gradeAtBest(page: Page, section: 'buffs' | 'spliced' | 'curses', tag: string): Promise<void> {
		await statRow(page, section, tag).locator('.riven-grade-slider').focus();
		await page.keyboard.press('End');
	}

	for (const [index, {title, section, tag}] of CARDS.entries()) {
		test(`the Reset all button under "${title}" resets that card's traits only`, async ({page}) => {
			const other = CARDS[(index + 1) % CARDS.length];
			const resetAll = page.locator('.card').filter({has: page.getByRole('heading', {name: title})})
				.getByRole('button', {name: 'Reset all'});
			await expect(resetAll).toBeDisabled();

			await gradeAtBest(page, section, tag);
			await gradeAtBest(page, other.section, other.tag);
			await expect(statRow(page, section, tag).locator('.riven-grade-result')).not.toBeEmpty();
			await expect(resetAll).toBeEnabled();

			await resetAll.click();

			await expect(statRow(page, section, tag).locator('.riven-grade-result')).toBeEmpty();
			await expect(resetAll).toBeDisabled();
			await expect(statRow(page, other.section, other.tag).locator('.riven-grade-result')).not.toBeEmpty();
		});
	}

	test('selects buffs and curses with the mouse or keyboard and recalculates the ranges', async ({page}) => {
		const buffs = page.getByRole('radiogroup', {name: 'Buffs'});
		const curses = page.getByRole('radiogroup', {name: 'Curses'});
		const bounds = statRow(page, 'buffs', 'WeaponDamageAmountMod').locator('.riven-grade-bounds span');
		const cursesCard = page.locator('[data-riven-card="curses"]');

		await buffs.locator('label[for="riven-buffs-two"]').click();
		await curses.locator('label[for="riven-curses-zero"]').click();

		await expect(buffs.getByRole('radio', {name: '2'})).toBeChecked();
		await expect(curses.getByRole('radio', {name: '0'})).toBeChecked();
		await expect(bounds).toHaveText(['176.4', '215.6']);
		await expect(cursesCard).toBeHidden();

		await buffs.getByRole('radio', {name: '2'}).press('ArrowRight');
		await curses.getByRole('radio', {name: '0'}).press('ArrowRight');

		await expect(buffs.getByRole('radio', {name: '3'})).toBeChecked();
		await expect(curses.getByRole('radio', {name: '1'})).toBeChecked();
		await expect(bounds).toHaveText(['167.1', '204.2']);
		await expect(cursesCard).toBeVisible();
	});

	test('jumps between rank 0 and 8 and recalculates the ranges', async ({page}) => {
		const rank = page.getByRole('slider', {name: 'Rank', exact: true});
		const bounds = statRow(page, 'buffs', 'WeaponDamageAmountMod').locator('.riven-grade-bounds span');
		const minButton = page.getByRole('button', {name: 'Minimum rank'});
		const maxButton = page.getByRole('button', {name: 'Maximum rank'});

		await minButton.click();
		await expect(rank).toHaveValue('0');
		await expect(bounds).toHaveText(['18.6', '22.7']);

		await maxButton.click();
		await expect(rank).toHaveValue('8');
		await expect(bounds).toHaveText(['167.1', '204.2']);

		await rank.press('Home');
		await expect(rank).toHaveValue('0');
		await rank.press('End');
		await expect(rank).toHaveValue('8');
	});

	test('keeps the settings in the URL, and restores them on reload', async ({page}) => {
		await page.locator('#weapon-name').fill('Skana');
		await page.locator('#weapon-name').blur();
		const rank = page.getByRole('slider', {name: 'Rank', exact: true});
		await rank.press('ArrowLeft');
		await rank.press('ArrowLeft');
		await rank.press('ArrowLeft');
		await page.locator('label[for="riven-buffs-two"]').click();
		await page.locator('label[for="riven-curses-zero"]').click();

		await expect(page).toHaveURL(/#weapon=Skana&lvl=5&buffs=2&curses=0$/u);

		await page.reload();

		await expect(page.locator('#weapon-name')).toHaveValue('Skana');
		await expect(page.locator('#rank')).toHaveValue('5');
		await expect(page.getByRole('radiogroup', {name: 'Buffs'}).getByRole('radio', {name: '2'})).toBeChecked();
		await expect(page.getByRole('radiogroup', {name: 'Curses'}).getByRole('radio', {name: '0'})).toBeChecked();
		await expect(page.locator('#riven-class')).toHaveValue(MELEE);
	});
});

// These look at the page as it opens, so they open it themselves
test.describe('Riven calculator (/riven-calc) as it opens', () => {
	test('shows the ranges for a rank 8 rifle Riven with 3 positive and 1 negative trait', async ({page}) => {
		const errors: string[] = [];
		page.on('pageerror', error => {
			errors.push(error.message);
		});

		await openCalculator(page);

		await expect(page.locator('h2')).toHaveText('Riven Calculator');
		await expect(page.locator('#riven-class')).toHaveValue('LotusRifleRandomModRare');
		const damage = statRow(page, 'buffs', 'WeaponDamageAmountMod');
		await expect(damage.locator('.riven-stat-label')).toHaveText('Damage');
		await expect(damage.locator('.riven-grade-bounds span')).toHaveText(['167.1', '204.2']);
		await expect(statRow(page, 'curses', 'WeaponCritChanceMod').locator('.riven-grade-bounds span')).toHaveText(['-148.5', '-121.5']);
		await expect(statRow(page, 'spliced', 'WeaponWeakpointDamage').locator('.riven-stat-label')).toHaveText('Weak Point Damage');
		expect(errors).toEqual([]);
	});

	test('grades a single displayed value only after interaction', async ({page}) => {
		await openCalculator(page, '#weapon=LotusRifleRandomModRare&lvl=0&buffs=2&curses=1');
		const curse = statRow(page, 'curses', 'WeaponFactionDamageGrineer');
		const input = curse.locator('.riven-grade-input');
		const grade = curse.locator('.riven-grade-result');
		const slider = curse.getByRole('slider');
		const gradeButton = curse.getByRole('button', {name: 'Grade Damage to Grineer at 0.97'});
		const reset = curse.getByRole('button', {name: 'Reset Damage to Grineer'});

		await expect(input).toHaveValue('0.97');
		await expect(slider).toHaveCount(0);
		await expect(curse.locator('.riven-grade-bounds').getByText('0.97', {exact: true})).toBeVisible();
		await expect(grade).toBeEmpty();
		await gradeButton.click();
		await expect(grade).toHaveText('F – S');

		await reset.click();
		await expect(grade).toBeEmpty();
		await gradeButton.focus();
		await expect(grade).toBeEmpty();
		await gradeButton.press('Enter');
		await expect(grade).toHaveText('F – S');

		await input.fill('0.96');
		await expect(grade).toContainText('X (');
		await input.fill('0.97');
		await expect(grade).toHaveText('F – S');

		await page.getByRole('slider', {name: 'Rank', exact: true}).press('ArrowRight');
		await expect(slider).toBeVisible();
		await expect(grade).toBeEmpty();
	});

	test('opens links made by the original calculator, ignoring the disposition they carried', async ({page}) => {
		await openCalculator(page, `#weapon=${SHOTGUN}%3A0.65&lvl=8&buffs=3&curses=1`);

		await expect(page.locator('#riven-class')).toHaveValue(SHOTGUN);
		await expect(statRow(page, 'buffs', 'WeaponZoomFovMod')).toBeVisible();
	});
});

test.describe('Original Riven calculator (/rivencalc)', () => {
	test('redirects to the new calculator, keeping the settings in the link', async ({page}) => {
		await setupMockRoutes(page, {freezeTime: false});
		await mockRivenCalcData(page);
		// The old page starts loading its external parser before the redirect takes over
		await page.route('**/warframe-riven-info/RivenParser.js', route => {
			void route.fulfill({status: 200, contentType: 'application/javascript', body: ''});
		});

		await page.goto('/rivencalc#weapon=Skana&lvl=3&buffs=2&curses=0');

		await expect(page).toHaveURL(/\/riven-calc#weapon=Skana&lvl=3&buffs=2&curses=0$/u);
		await expect(page.locator('h2')).toHaveText('Riven Calculator');
		await expect(page.locator('#rank')).toHaveValue('3');
	});
});
