import { createHash } from 'node:crypto';

export interface NamedGroupInput {
	/** Name of the group's largest pass 1 chunk. */
	anchor: string;
	/** Smallest pass 1 file name in the group. */
	firstFile: string;
}

const hashName = (prefix: string, parts: string[]): string =>
	prefix + createHash('sha1').update(parts.join('\n')).digest('hex').slice(0, 8);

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
 * Names each group from a hash of its anchor, so a group keeps its import map key while its
 * largest chunk keeps its name. Among groups sharing an anchor, the first by first file keeps
 * the plain hash and the others add a counter.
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
				compare(groups[x].firstFile, groups[y].firstFile),
		);
	const names = new Array<string>(groups.length);
	const used = new Set<string>();
	for (const g of order) {
		const { anchor } = groups[g];
		let name = hashName(prefix, [anchor]);
		for (let i = 1; used.has(name); i++) {
			name = hashName(prefix, [anchor, String(i)]);
		}
		names[g] = name;
		used.add(name);
	}
	return names;
}
