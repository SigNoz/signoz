import { UPlotConfigBuilder } from 'lib/uPlotV2/config/UPlotConfigBuilder';
import { render, screen } from 'tests/test-utils';

import { PlotContextProvider } from '../../context/PlotContext';
import UPlotChart from '../UPlotChart/UPlotChart';

function Broken(): JSX.Element {
	throw new Error('broken overlay');
}

describe('ChartErrorFallback', () => {
	it('replaces a chart whose render throws', () => {
		const consoleError = jest.spyOn(console, 'error').mockImplementation();

		// Zero-sized, so no plot is created: only the boundary is under test.
		render(
			<PlotContextProvider>
				<UPlotChart
					config={new UPlotConfigBuilder({ id: 'chart' })}
					data={[[1], [2]]}
					width={0}
					height={0}
				>
					<Broken />
				</UPlotChart>
			</PlotContextProvider>,
		);

		expect(screen.getByTestId('chart-error-fallback')).toHaveTextContent(
			'This chart could not be drawn.',
		);
		expect(screen.queryByTestId('uplot-main-div')).not.toBeInTheDocument();
		consoleError.mockRestore();
	});
});
