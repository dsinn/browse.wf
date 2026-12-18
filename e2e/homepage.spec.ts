import {expect, test} from '@playwright/test';
import {setupMockRoutes} from './helpers/api-mocks';

test('homepage search handles an initial query and subsequent input with fallback regions', async ({page}) => {
	await setupMockRoutes(page);
	await page.goto('/#q=Excalibur');
	const results = page.locator('#results');
	await expect(results).toContainText(/excalibur/iu);
	await page.locator('#query').fill('Rhino');
	await expect(page).toHaveURL(/#q=Rhino$/u);
	await expect(results).toContainText(/rhino/iu);
});
