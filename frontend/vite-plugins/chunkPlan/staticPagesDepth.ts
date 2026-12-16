import { STATIC_PAGES_DEPTH } from './constants';

/** Depth of `static[:depth]`; null keeps the recorded pages.json audiences. */
export function staticPagesDepth(value: string | undefined): number | null {
	const [kind, depth] = (value ?? '').split(':');
	if (kind !== 'static') {
		return null;
	}
	const levels = depth === undefined ? STATIC_PAGES_DEPTH : Number(depth);
	return Number.isInteger(levels) && levels >= 0 ? levels : STATIC_PAGES_DEPTH;
}
