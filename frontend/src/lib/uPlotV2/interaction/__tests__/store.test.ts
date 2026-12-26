import { createInteractionStore } from '../store';
import { type CursorSnapshot, type Hit, HitKind } from '../types';

const cursor: CursorSnapshot = {
	left: 10,
	top: 20,
	idx: 3,
	idxs: [null, 3],
	viaSync: false,
};
const hit: Hit = {
	kind: HitKind.Series,
	key: 'series:1',
	data: { seriesIndex: 1 },
};

describe('createInteractionStore', () => {
	it('pins only when there is a hit, and freezes the hit, cursor and focus', () => {
		const store = createInteractionStore();
		expect(store.getState().pin()).toBe(false);

		store.setState({ hit, cursor, focus: { seriesIndex: 1 } });
		expect(store.getState().pin()).toBe(true);
		const pinned = { hit, cursor, seriesIndex: 1 };
		expect(store.getState().pinned).toStrictEqual(pinned);

		store.setState({ hit: null, cursor: null, focus: { seriesIndex: 2 } });
		expect(store.getState().pinned).toStrictEqual(pinned);

		store.getState().unpin();
		expect(store.getState().pinned).toBeNull();
	});

	it('does not notify for a focus that did not change', () => {
		const store = createInteractionStore();
		const listener = jest.fn();
		store.subscribe(listener);

		store.getState().focusSeries(2);
		store.getState().focusSeries(2);
		expect(listener).toHaveBeenCalledTimes(1);

		store.getState().focusSeries(3);
		expect(listener).toHaveBeenCalledTimes(2);
	});

	it('keeps resolvers in descending priority and removes them', () => {
		const store = createInteractionStore();
		const low = { priority: 0, resolve: (): null => null };
		const high = { priority: 100, resolve: (): null => null };
		const mid = { priority: 50, resolve: (): null => null };

		store.getState().addResolver(low);
		const removeHigh = store.getState().addResolver(high);
		store.getState().addResolver(mid);
		expect(store.getState().resolvers).toStrictEqual([high, mid, low]);

		removeHigh();
		expect(store.getState().resolvers).toStrictEqual([mid, low]);
	});
});
