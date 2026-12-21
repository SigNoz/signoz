/** Finds the group-by keys anywhere in a postable rule, whatever its query kind. */
export function collectGroupByKeys(rule: unknown): string[] {
	const keys = new Set<string>();
	const visit = (node: unknown): void => {
		if (Array.isArray(node)) {
			node.forEach(visit);
			return;
		}
		if (!node || typeof node !== 'object') {
			return;
		}
		Object.entries(node).forEach(([field, value]) => {
			if (field === 'groupBy' && Array.isArray(value)) {
				value.forEach((item) => {
					const name =
						(item as { name?: string; key?: string })?.name ??
						(item as { key?: string })?.key;
					if (name) {
						keys.add(name);
					}
				});
				return;
			}
			visit(value);
		});
	};
	visit(rule);
	return [...keys];
}
