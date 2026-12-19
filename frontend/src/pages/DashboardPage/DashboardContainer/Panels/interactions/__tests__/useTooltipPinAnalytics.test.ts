import { Events } from 'constants/events';
import { HitKind } from 'lib/uPlotV2/interaction/types';
import type { ChartClickData } from 'lib/uPlotV2/plugins/TooltipPlugin/types';
import { renderHook } from 'tests/test-utils';
import { logEventMock } from '__tests__/logEventMock';

import { useTooltipPinAnalytics } from '../useTooltipPinAnalytics';

function clickAt(seriesIndex: number): ChartClickData {
	return {
		xValue: 1795948200,
		yValue: 412.5,
		focusedSeries: {
			seriesIndex,
			seriesName: 'checkout',
			value: 412.5,
			color: '#f00',
		},
		clickedDataTimestamp: 1795948200,
		mouseX: 0,
		mouseY: 0,
		absoluteMouseX: 0,
		absoluteMouseY: 0,
		hit: {
			kind: HitKind.Series,
			key: `series:${seriesIndex}`,
			data: { seriesIndex },
		},
	};
}

describe('useTooltipPinAnalytics', () => {
	it('logs a pin and an unpin once each, and hands every change on', () => {
		const onPinChange = jest.fn();
		const { result } = renderHook(() =>
			useTooltipPinAnalytics('panel-1', onPinChange),
		);
		const first = clickAt(1);
		const second = clickAt(2);

		result.current(first);
		result.current(second);
		result.current(null);
		result.current(null);

		expect(logEventMock.mock.calls).toEqual([
			[Events.TOOLTIP_PINNED, { id: 'panel-1' }],
			[Events.TOOLTIP_UNPINNED, { id: 'panel-1' }],
		]);
		expect(onPinChange.mock.calls).toEqual([[first], [second], [null], [null]]);
	});
});
