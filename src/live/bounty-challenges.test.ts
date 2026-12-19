import {expect, test, vi} from 'vitest';
import {fetchExport} from '../public-export-fetcher';
import {withTranslationFallback} from '../translation-fallback';

const path = '/Lotus/Types/Challenges/EntratiLab/EntratiLabNearConduitVulnerabilityChallenge';

test('restores the removed challenge and its English translations', async () => {
	vi.mocked(fetch).mockResolvedValueOnce(Response.json({}));
	const challenges = await fetchExport('ExportChallenges');
	const dict = withTranslationFallback({});
	expect(challenges[path].requiredCount).toBe(1);
	expect(dict[challenges[path].name]).toBe('Determined Demolishers');
	expect(dict[challenges[path].description]).toBe('Demolishers invulnerable until 40m from Conduit');
});

test('preserves the upstream challenge when it returns', async () => {
	const challenge = {name: 'UpdatedName', description: 'UpdatedDescription', requiredCount: 3};
	vi.mocked(fetch).mockResolvedValueOnce(Response.json({[path]: challenge}));
	const challenges = await fetchExport('ExportChallenges');
	expect(challenges[path]).toEqual(challenge);
});
