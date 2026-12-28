import type { ReactNode } from 'react';
import { safeNavigateMock } from '__tests__/safeNavigateMock';
import {
	createCustomTimeRange,
	GlobalTimeProvider,
	useGlobalTime,
} from 'store/globalTime';
import { act, AllTheProviders, renderHook } from 'tests/test-utils';

import { CHARTS_ONLY } from '../../../../controls/presets';
import type { DashboardControlsInput } from '../../../../controls/types';
import { useDashboardStore } from '../../../../store/useDashboardStore';
import { usePanelInteractions } from '../usePanelInteractions';

function dragSelect(controls?: DashboardControlsInput): void {
	useDashboardStore
		.getState()
		.setEditContext({ dashboardId: 'd1', refetch: jest.fn(), controls });
	const { result } = renderHook(() => usePanelInteractions(), {
		wrapper: AllTheProviders,
	});
	result.current.onDragSelect(1_000, 2_000);
}

describe('usePanelInteractions drag-to-zoom', () => {
	afterEach(() => {
		useDashboardStore
			.getState()
			.setEditContext({ dashboardId: '', refetch: jest.fn() });
	});

	it('writes the dragged range to the URL', () => {
		dragSelect();

		expect(safeNavigateMock).toHaveBeenCalledWith(
			expect.stringContaining('startTime=1000&endTime=2000'),
		);
	});

	it('does nothing when the host turns zoom off', () => {
		dragSelect({ panelActions: { zoom: false } });

		expect(safeNavigateMock).not.toHaveBeenCalled();
	});

	it('still zooms when the host hides the toolbar but leaves zoom on', () => {
		dragSelect({ toolbar: false });

		expect(safeNavigateMock).toHaveBeenCalled();
	});

	it("zooms the host's time and leaves the page's alone", () => {
		const { result } = renderHook(
			() => ({
				interactions: usePanelInteractions(),
				hostTime: useGlobalTime((s) => s.selectedTime),
			}),
			{
				wrapper: ({ children }: { children: ReactNode }): JSX.Element => (
					<AllTheProviders>
						<GlobalTimeProvider initialTime="30m">{children}</GlobalTimeProvider>
					</AllTheProviders>
				),
			},
		);

		act(() => result.current.interactions.onDragSelect(1_000, 2_000));

		expect(result.current.hostTime).toBe(createCustomTimeRange(1e9, 2e9));
		expect(safeNavigateMock).not.toHaveBeenCalled();
	});

	it('still zooms on a charts-only mount', () => {
		dragSelect(CHARTS_ONLY);

		expect(safeNavigateMock).toHaveBeenCalled();
	});
});
