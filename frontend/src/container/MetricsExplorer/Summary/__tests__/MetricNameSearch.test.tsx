import { fireEvent, render, screen, userEvent } from 'tests/test-utils';
import * as metricsGeneratedAPI from 'api/generated/services/metrics';

import MetricNameSearch from '../MetricNameSearch';

describe('MetricNameSearch', () => {
	beforeEach(() => {
		jest.spyOn(metricsGeneratedAPI, 'useListMetrics').mockReturnValue({
			data: { data: { metrics: [{ metricName: 'http_requests' }] } },
			isLoading: false,
			isError: false,
		} as unknown as ReturnType<typeof metricsGeneratedAPI.useListMetrics>);
	});

	it('applies the typed text on Enter', async () => {
		const onFilterChange = jest.fn();
		render(
			<MetricNameSearch
				queryFilterExpression={{ expression: '' }}
				onFilterChange={onFilterChange}
			/>,
		);

		await userEvent.click(screen.getByTestId('metric-name-search-button'));
		const input = await screen.findByTestId('metric-name-search-input-field');
		fireEvent.change(input, { target: { value: 'latency' } });
		fireEvent.keyDown(input, { key: 'Enter' });

		expect(onFilterChange).toHaveBeenCalledWith(
			expect.stringContaining('latency'),
		);
	});
});
