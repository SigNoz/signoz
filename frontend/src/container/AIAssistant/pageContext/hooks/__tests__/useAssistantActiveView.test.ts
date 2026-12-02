import { renderHook } from 'tests/test-utils';

import { useAssistantActiveView } from '../useAssistantActiveView';
import { useAssistantPageStore } from '../../store/useAssistantPageStore';

function activeViewPath(): string[] {
	return useAssistantPageStore.getState().activeViewPath;
}

afterEach(() => {
	useAssistantPageStore.setState({ activeViewPath: [] });
});

describe('useAssistantActiveView', () => {
	it('publishes the tab while its owner is mounted, and follows a tab change', () => {
		const { rerender, unmount } = renderHook(
			({ tab }: { tab: string | null }) => useAssistantActiveView(tab),
			{ initialProps: { tab: 'overview' } },
		);
		expect(activeViewPath()).toStrictEqual(['overview']);

		rerender({ tab: 'db_calls' });
		expect(activeViewPath()).toStrictEqual(['db_calls']);

		unmount();
		expect(activeViewPath()).toStrictEqual([]);
	});

	it("never clears the next owner's tab when an old owner leaves", () => {
		const old = renderHook(() => useAssistantActiveView('history'));
		renderHook(() => useAssistantActiveView('overview'));

		old.unmount();

		expect(activeViewPath()).toStrictEqual(['overview']);
	});
});
