export function getRegionName(node, dict) {
    const name = dict[node.name];
    const hub = node.hubName && dict[node.hubName];
    return name && hub ? `${name} (${hub})` : name;
}
//# sourceMappingURL=region-names.js.map