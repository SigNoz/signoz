import { renderHook } from '@testing-library/react';
import logEvent from 'api/common/logEvent';
import { Events } from 'constants/events';
import type { ChartClickData } from 'lib/uPlotV2/plugins/TooltipPlugin/types';

import { useTooltipPinAnalytics } from '../useTooltipPinAnalytics';

jest.mock('api/common/logEvent', () => jest.fn());

const click = (xValue: number): ChartClickData =>
	({ xValue }) as unknown as ChartClickData;

describe('useTooltipPinAnalytics', () => {
	beforeEach(() => jest.mocked(logEvent).mockClear());

	it('logs a pin and an unpin once each, and hands every change on', () => {
		const onPinChange = jest.fn();
		const { result } = renderHook(() =>
			useTooltipPinAnalytics('panel-1', onPinChange),
		);

		result.current(click(1));
		result.current(click(2));
		result.current(null);
		result.current(null);

		expect(jest.mocked(logEvent).mock.calls).toEqual([
			[Events.TOOLTIP_PINNED, { id: 'panel-1' }],
			[Events.TOOLTIP_UNPINNED, { id: 'panel-1' }],
		]);
		expect(onPinChange.mock.calls).toEqual([
			[click(1)],
			[click(2)],
			[null],
			[null],
		]);
	});
});
