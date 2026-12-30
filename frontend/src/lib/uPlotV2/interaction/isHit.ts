import type { Hit } from './types';

/** Narrows a hit by its kind: `isHit<ScatterPointHit>(hit, ScatterHitKind.Point)`. */
export function isHit<H extends Hit>(
	hit: Hit | null,
	kind: H['kind'],
): hit is H {
	return hit?.kind === kind;
}
