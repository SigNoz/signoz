import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

/** Group name to the key of the largest module of each chunk merged into it. */
export interface PlanLock {
	groups: Record<string, string[]>;
}

export interface NamedGroupInput {
	/** Keys of every module in the group. */
	keys: string[];
	/** Keys written to the lock for this group. */
	anchors: string[];
}

export function readLockFile(file: string): PlanLock | null {
	return existsSync(file)
		? (JSON.parse(readFileSync(file, 'utf8')) as PlanLock)
		: null;
}

export function writeLockFile(file: string, lock: PlanLock): void {
	writeFileSync(file, `${JSON.stringify(lock, null, '\t')}\n`);
}

const hashName = (prefix: string, keys: string[]): string =>
	prefix + createHash('sha1').update(keys.join('\n')).digest('hex').slice(0, 8);

/**
 * Names each group after the lock group it shares the most modules with, each lock name used once,
 * so a group keeps its import map key across releases. Other groups are named from their members.
 */
export function nameGroups(
	groups: NamedGroupInput[],
	lock: PlanLock | null,
	prefix: string,
): string[] {
	const names: (string | null)[] = groups.map(() => null);
	const used = new Set<string>();
	if (lock) {
		const lockOf = new Map<string, string>();
		for (const [name, keys] of Object.entries(lock.groups)) {
			keys.forEach((key) => lockOf.set(key, name));
		}
		const pairs: [number, string, number][] = [];
		groups.forEach((group, g) => {
			const overlap = new Map<string, number>();
			for (const key of group.keys) {
				const name = lockOf.get(key);
				if (name) {
					overlap.set(name, (overlap.get(name) ?? 0) + 1);
				}
			}
			overlap.forEach((count, name) => pairs.push([count, name, g]));
		});
		pairs.sort(
			(x, y) => y[0] - x[0] || (x[1] < y[1] ? -1 : x[1] > y[1] ? 1 : x[2] - y[2]),
		);
		for (const [, name, g] of pairs) {
			if (!names[g] && !used.has(name)) {
				names[g] = name;
				used.add(name);
			}
		}
	}
	return groups.map((group, g) => {
		const inherited = names[g];
		if (inherited) {
			return inherited;
		}
		const keys = [...group.keys].sort();
		let name = hashName(prefix, keys);
		for (let i = 1; used.has(name); i++) {
			name = hashName(prefix, [...keys, String(i)]);
		}
		used.add(name);
		return name;
	});
}

export function lockOf(
	groups: { name: string; anchors: string[] }[],
): PlanLock {
	const sorted = [...groups].sort((x, y) => (x.name < y.name ? -1 : 1));
	return {
		groups: Object.fromEntries(
			sorted.map((g) => [g.name, [...new Set(g.anchors)].sort()]),
		),
	};
}
