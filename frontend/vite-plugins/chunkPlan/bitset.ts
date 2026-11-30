export type Bitset = Uint32Array;

export function makeBitset(size: number): Bitset {
	return new Uint32Array((size + 31) >>> 5);
}

export function setBit(bits: Bitset, index: number): void {
	bits[index >>> 5] |= 1 << (index & 31);
}

export function hasBit(bits: Bitset, index: number): boolean {
	return ((bits[index >>> 5] >>> (index & 31)) & 1) === 1;
}

/** Ors `source` into `target`; returns whether `target` changed. */
export function orInto(target: Bitset, source: Bitset): boolean {
	let changed = false;
	for (let w = 0; w < target.length; w++) {
		const value = (target[w] | source[w]) >>> 0;
		if (value !== target[w]) {
			target[w] = value;
			changed = true;
		}
	}
	return changed;
}

export function popcount(word: number): number {
	let x = word - ((word >>> 1) & 0x55555555);
	x = (x & 0x33333333) + ((x >>> 2) & 0x33333333);
	return (((x + (x >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
}

/** Visits the index of every set bit in ascending order. */
export function forEachBit(bits: Bitset, visit: (index: number) => void): void {
	for (let w = 0; w < bits.length; w++) {
		let x = bits[w];
		while (x) {
			const lowest = x & -x;
			visit((w << 5) + (31 - Math.clz32(lowest)));
			x ^= lowest;
		}
	}
}

/** Visits the set bits of `a & ~b`. */
export function forEachBitAndNot(
	a: Bitset,
	b: Bitset,
	visit: (index: number) => void,
): void {
	for (let w = 0; w < a.length; w++) {
		let x = a[w] & ~b[w];
		while (x) {
			const lowest = x & -x;
			visit((w << 5) + (31 - Math.clz32(lowest)));
			x ^= lowest;
		}
	}
}

export function unionOf(a: Bitset, b: Bitset): Bitset {
	const out = new Uint32Array(a.length);
	for (let w = 0; w < a.length; w++) {
		out[w] = a[w] | b[w];
	}
	return out;
}
