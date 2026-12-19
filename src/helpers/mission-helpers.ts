/**
 Canonicalizes a mission type string for filter key lookup.
 Mission variants can share a checkbox while keeping their own display names.
 */
export function canonicalizeMissionType(missionType: string): string {
	switch (missionType) {
		case 'MT_INTEL': {
			return 'MT_SPY';
		}

		case 'MT_SANDSTORM_SURVIVAL': {
			return 'MT_SURVIVAL';
		}

		default: {
			return missionType;
		}
	}
}
