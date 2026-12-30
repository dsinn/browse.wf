import {
	afterEach,
	describe,
	expect,
	test,
	vi,
} from 'vitest';
import {normalizePageUrl} from './page-setup';

afterEach(() => {
	vi.restoreAllMocks();
	history.replaceState(null, '', '/');
});

describe('page URL normalization', () => {
	test.each([
		['/live.html', '/live'],
		['/browse.wf/profile.html?name=A%20B#equipment', '/browse.wf/profile?name=A%20B#equipment'],
		['/live.html?next=file.html#', '/live?next=file.html#'],
		['/live.html#access_token=abc', '/live#access_token=abc'],
	])('normalizes %s without adding a history entry', (original, expected) => {
		history.replaceState({saved: true}, '', original);
		const {length} = history;
		normalizePageUrl();
		expect(location.href).toBe(location.origin + expected);
		expect(history.state).toEqual({saved: true});
		expect(history.length).toBe(length);
	});

	test.each(['/live', '/live#equipment', '/live?foo=bar#', '/live?file=test.html', '/file.html/data', '/data.json'])('leaves %s alone', url => {
		history.replaceState(null, '', url);
		const replaceState = vi.spyOn(history, 'replaceState');
		normalizePageUrl();
		expect(replaceState).not.toHaveBeenCalled();
	});

	test.each(['popstate', 'pageshow'])('cleans URLs on %s', event => {
		history.replaceState(null, '', '/arbys.html#');
		globalThis.dispatchEvent(new Event(event));
		expect(location.href).toBe(location.origin + '/arbys#');
	});
});
