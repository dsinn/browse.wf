import {expect, test, vi} from 'vitest';

test('selects the light-mode favicon when the DOM is ready', async ({onTestFinished}) => {
	const favicon = document.createElement('link');
	favicon.rel = 'icon';
	favicon.href = '/original.png';
	document.head.append(favicon);

	const readyState = vi.spyOn(document, 'readyState', 'get').mockReturnValue('loading');
	const matchMedia = vi.fn().mockReturnValue({matches: false, addEventListener: vi.fn()});
	vi.stubGlobal('matchMedia', matchMedia);
	onTestFinished(() => {
		favicon.remove();
		readyState.mockRestore();
		vi.unstubAllGlobals();
	});

	await import('./page-setup');
	document.dispatchEvent(new Event('DOMContentLoaded'));

	expect(matchMedia).toHaveBeenCalledWith('(prefers-color-scheme: dark)');
	expect(favicon.href).toBe(`${location.origin}/src/assets/favicon-light.svg`);
});
