const itemName = (item: unknown): string | undefined => {
	if (typeof item === 'string') {
		return item;
	}
	const { name, key } = (item ?? {}) as { name?: string; key?: string };
	return name ?? key;
};

/** Names listed under `fieldName` anywhere in a postable rule, whatever its query kind. */
export function collectRuleFieldNames(
	rule: unknown,
	fieldName: 'groupBy' | 'channels',
): string[] {
	const names = new Set<string>();
	const visit = (node: unknown): void => {
		if (Array.isArray(node)) {
			node.forEach(visit);
			return;
		}
		if (!node || typeof node !== 'object') {
			return;
		}
		Object.entries(node).forEach(([field, value]) => {
			if (field !== fieldName || !Array.isArray(value)) {
				visit(value);
				return;
			}
			value.forEach((item) => {
				const name = itemName(item);
				if (name) {
					names.add(name);
				}
			});
		});
	};
	visit(rule);
	return [...names];
}
