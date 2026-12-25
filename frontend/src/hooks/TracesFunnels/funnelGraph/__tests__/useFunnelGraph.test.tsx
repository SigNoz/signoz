import { renderHook } from '@testing-library/react';
import uPlot from 'uplot';

import useFunnelGraph from '../../useFunnelGraph';
import { HoveredBar } from '../types';

jest.mock('hooks/useDarkMode', () => ({ useIsDarkMode: (): boolean => true }));

describe('useFunnelGraph', () => {
	it('redraws the plot when the hovered bar changes, keeping its config', () => {
		const redraw = jest.fn();
		const data = { total_s1_spans: 10, total_s1_errored_spans: 1 };
		const { result, rerender } = renderHook(
			({ hoveredBar }: { hoveredBar: HoveredBar | null }) =>
				useFunnelGraph({ data, hoveredBar }),
			{ initialProps: { hoveredBar: null as HoveredBar | null } },
		);
		const { config } = result.current;
		result.current.plotRef({ redraw } as unknown as uPlot);

		rerender({ hoveredBar: { index: 0, type: 'total' } });

		expect(redraw).toHaveBeenCalledWith(true, false);
		expect(result.current.config).toBe(config);
	});
});
