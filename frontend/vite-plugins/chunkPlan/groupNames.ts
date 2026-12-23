export interface NamedGroupInput {
	/** Name of the group's largest pass 1 chunk. */
	anchor: string;
	/** Smallest module key in the group: unlike a file name, it carries no content hash. */
	firstModule: string;
}

/** Keeps the name usable as a file name and an import map key. */
const groupName = (prefix: string, anchor: string, n: number): string =>
	prefix + anchor.replace(/[^\w.-]/g, '_') + (n > 1 ? `-${n}` : '');

const compare = (x: string, y: string): number => {
	if (x === y) {
		return 0;
	}
	return x < y ? -1 : 1;
};

/** Name of the chunk with the most bytes among `members`, ties by name. */
export function largestChunkName(
	members: number[],
	size: number[],
	names: string[],
): string {
	const largest = members.reduce((best, i) =>
		size[i] > size[best] || (size[i] === size[best] && names[i] < names[best])
			? i
			: best,
	);
	return names[largest];
}

/**
 * Names each group after its anchor, so a group keeps its import map key while its largest
 * chunk keeps its name. Among groups sharing an anchor, the first by first module keeps the plain
 * name and the others add a counter from 2.
 */
export function nameGroups(
	groups: NamedGroupInput[],
	prefix: string,
): string[] {
	const order = groups
		.map((_, g) => g)
		.sort(
			(x, y) =>
				compare(groups[x].anchor, groups[y].anchor) ||
				compare(groups[x].firstModule, groups[y].firstModule),
		);
	const names = new Array<string>(groups.length);
	const used = new Set<string>();
	for (const g of order) {
		const { anchor } = groups[g];
		let name = groupName(prefix, anchor, 1);
		for (let n = 2; used.has(name); n++) {
			name = groupName(prefix, anchor, n);
		}
		names[g] = name;
		used.add(name);
	}
	return names;
}
