import type { VirtuosoHandle } from 'react-virtuoso';
import { renderHook } from 'tests/test-utils';

import { QUEUE_CLEARANCE_PX } from '../constants';
import { useKeepEndInView } from '../useKeepEndInView';

const scrollToIndex = jest.fn() as jest.MockedFunction<
	VirtuosoHandle['scrollToIndex']
>;
const virtuoso: VirtuosoHandle = {
	scrollToIndex,
	scrollIntoView: jest.fn(),
	scrollTo: jest.fn(),
	scrollBy: jest.fn(),
	autoscrollToBottom: jest.fn(),
};

/** A list whose end is this far below the view once the waiting message has made room. */
function scrollerFromEnd(distance: number): HTMLElement {
	const scroller = document.createElement('div');
	Object.defineProperties(scroller, {
		scrollHeight: { value: 1000 + distance },
		clientHeight: { value: 400 },
	});
	scroller.scrollTop = 600;
	return scroller;
}

function renderKeepEnd(distance: number): {
	rerender: (hasQueue: boolean) => void;
} {
	const { result, rerender } = renderHook(
		(hasQueue: boolean) => useKeepEndInView({ current: virtuoso }, hasQueue),
		{ initialProps: false },
	);
	result.current(scrollerFromEnd(distance));
	return { rerender };
}

beforeEach(() => scrollToIndex.mockClear());

it('scrolls clear of the first waiting message, once', () => {
	const { rerender } = renderKeepEnd(QUEUE_CLEARANCE_PX);
	expect(scrollToIndex).not.toHaveBeenCalled();

	rerender(true);
	rerender(true);

	expect(scrollToIndex).toHaveBeenCalledTimes(1);
	expect(scrollToIndex).toHaveBeenCalledWith({ index: 'LAST', align: 'end' });
});

it('leaves a user who scrolled up where they are', () => {
	const { rerender } = renderKeepEnd(QUEUE_CLEARANCE_PX + 100);

	rerender(true);

	expect(scrollToIndex).not.toHaveBeenCalled();
});
