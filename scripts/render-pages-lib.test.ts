import {describe, expect, test} from 'vitest';
import {transformPhpLinks} from './render-pages-lib.js';

describe('rendered page links', () => {
	test.each([
		['<a href="/live.php">Live</a>', '<a href="/live">Live</a>'],
		['<a href="/profile.php?name=Test#equipment">Profile</a>', '<a href="/profile?name=Test#equipment">Profile</a>'],
		['<a href="/live.html#section">Live</a>', '<a href="/live#section">Live</a>'],
		['<a href="/browse.wf/live.html?next=foo.html#section">Live</a>', '<a href="/browse.wf/live?next=foo.html#section">Live</a>'],
	])('normalizes %s', (html, expected) => {
		expect(transformPhpLinks(html)).toBe(expected);
	});

	test.each([
		'<a href="https://example.com/page.html">External</a>',
		'<a href="//example.com/page.php">External</a>',
		'<a href="#file.html">Fragment</a>',
		'<a href="?file=page.html">Query</a>',
		'<a href="/live?file=page.html">Query</a>',
		'<a href="/live#file.html">Fragment</a>',
		'<a href="/file.html/data">Path</a>',
		'<a href="/live">Live</a>',
		'<script src="/script.html"></script>',
	])('preserves %s', html => {
		expect(transformPhpLinks(html)).toBe(html);
	});
});
