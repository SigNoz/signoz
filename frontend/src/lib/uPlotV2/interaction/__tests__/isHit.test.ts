import { isHit } from '../isHit';
import type { Hit } from '../types';

const HIT: Hit = { kind: 'slice', key: 'a', data: null };

describe('isHit', () => {
	it.each<[string, Hit | null, string, boolean]>([
		['a hit of the kind', HIT, 'slice', true],
		['a hit of another kind', HIT, 'point', false],
		['no hit', null, 'slice', false],
	])('tells %s', (_, hit, kind, expected) => {
		expect(isHit(hit, kind)).toBe(expected);
	});
});
