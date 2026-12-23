import { act, renderHook } from 'tests/test-utils';

import { useLogNavigation } from '../useLogNavigation';

interface TestLog {
	id: string;
	label: string;
}

const logs: TestLog[] = [
	{ id: 'a', label: 'first' },
	{ id: 'b', label: 'second' },
	{ id: 'c', label: 'third' },
];

const onNavigateLog = jest.fn() as jest.MockedFunction<(log: TestLog) => void>;
const onScrollToLog = jest.fn() as jest.MockedFunction<(id: string) => void>;

function renderNavigation(
	activeLogId: string,
	list: TestLog[] | undefined = logs,
) {
	return renderHook(() =>
		useLogNavigation<TestLog>({
			logs: list,
			activeLogId,
			onNavigateLog,
			onScrollToLog,
		}),
	);
}

beforeEach(() => {
	jest.clearAllMocks();
});

describe('useLogNavigation', () => {
	it('disables previous on the first log', () => {
		const { result } = renderNavigation('a');

		expect(result.current.isPrevDisabled).toBe(true);
		expect(result.current.isNextDisabled).toBe(false);
	});

	it('disables next on the last log', () => {
		const { result } = renderNavigation('c');

		expect(result.current.isPrevDisabled).toBe(false);
		expect(result.current.isNextDisabled).toBe(true);
	});

	it('enables both in the middle', () => {
		const { result } = renderNavigation('b');

		expect(result.current.isPrevDisabled).toBe(false);
		expect(result.current.isNextDisabled).toBe(false);
	});

	it('moves to the next log and scrolls to it', () => {
		const { result } = renderNavigation('b');

		act(() => result.current.goToNext());

		expect(onNavigateLog).toHaveBeenCalledWith(logs[2]);
		expect(onScrollToLog).toHaveBeenCalledWith('c');
	});

	it('moves to the previous log and scrolls to it', () => {
		const { result } = renderNavigation('b');

		act(() => result.current.goToPrev());

		expect(onNavigateLog).toHaveBeenCalledWith(logs[0]);
		expect(onScrollToLog).toHaveBeenCalledWith('a');
	});

	it('does nothing past the ends', () => {
		const { result } = renderNavigation('a');

		act(() => result.current.goToPrev());

		expect(onNavigateLog).not.toHaveBeenCalled();
		expect(onScrollToLog).not.toHaveBeenCalled();
	});

	it('disables both when the active log is not in the list', () => {
		const { result } = renderNavigation('missing');

		expect(result.current.isPrevDisabled).toBe(true);
		expect(result.current.isNextDisabled).toBe(true);
	});

	it('disables both without logs', () => {
		const { result } = renderNavigation('a', []);

		expect(result.current.isPrevDisabled).toBe(true);
		expect(result.current.isNextDisabled).toBe(true);
	});
});
