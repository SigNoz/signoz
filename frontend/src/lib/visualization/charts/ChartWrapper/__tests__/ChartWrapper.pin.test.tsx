import type { ReactNode } from 'react';
import { LegendPosition } from 'lib/uPlotV2/components/types';
import { UPlotConfigBuilder } from 'lib/uPlotV2/config/UPlotConfigBuilder';
import type {
	ChartClickData,
	TooltipPluginProps,
} from 'lib/uPlotV2/plugins/TooltipPlugin/types';
import { render } from 'tests/test-utils';

import ChartWrapper from '../ChartWrapper';

const mockTooltipProps = jest.fn() as jest.MockedFunction<
	(props: Pick<TooltipPluginProps, 'onPinChange'>) => void
>;

jest.mock('lib/uPlotV2/components/UPlotChart/UPlotChart', () => ({
	__esModule: true,
	default: ({ children }: { children?: ReactNode }): JSX.Element => (
		<>{children}</>
	),
}));
jest.mock('lib/uPlotV2/plugins/TooltipPlugin/TooltipPlugin', () => ({
	__esModule: true,
	default: (props: Pick<TooltipPluginProps, 'onPinChange'>): null => {
		mockTooltipProps(props);
		return null;
	},
}));

describe('ChartWrapper — pin change', () => {
	it("hands the tooltip the caller's pin handler", () => {
		const onPinChange = jest.fn() as jest.MockedFunction<
			(clickData: ChartClickData | null) => void
		>;
		render(
			<ChartWrapper
				config={new UPlotConfigBuilder({ id: 'chart' })}
				data={[[1], [2]]}
				width={400}
				height={300}
				legendConfig={{ position: LegendPosition.BOTTOM }}
				showLegend={false}
				onPinChange={onPinChange}
			/>,
		);

		expect(mockTooltipProps.mock.lastCall?.[0].onPinChange).toBe(onPinChange);
	});
});
