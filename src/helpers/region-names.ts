import type {IRegion} from 'warframe-public-export-plus';

export function getRegionName(node: Pick<IRegion, 'name'> & {hubName?: string}, dict: Record<string, string>): string | undefined {
	const name = dict[node.name];
	const hub = node.hubName && dict[node.hubName];
	return name && hub ? `${name} (${hub})` : name;
}
