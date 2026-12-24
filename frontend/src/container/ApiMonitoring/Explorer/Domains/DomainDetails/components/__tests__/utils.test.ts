import { initialQueriesMap } from 'constants/queryBuilder';
import onClickPlugin from 'lib/uPlotLib/plugins/onClickPlugin';
import type { MetricRangePayloadProps } from 'types/api/metrics/getQueryRange';

import { prepareStatusCodeBarChartsConfig } from '../utils';

jest.mock('lib/uPlotLib/plugins/onClickPlugin', () => ({
	__esModule: true,
	default: jest.fn().mockReturnValue({ name: 'onClickPlugin' }),
}));

const apiResponse: MetricRangePayloadProps = {
	data: {
		result: [],
		resultType: 'matrix',
		newResult: { data: { result: [], resultType: 'matrix' } },
	},
};

const params = {
	timezone: { name: 'UTC', value: 'UTC', offset: 'UTC', searchIndex: 'UTC' },
	isDarkMode: true,
	query: initialQueriesMap.metrics,
	onDragSelect: jest.fn(),
	apiResponse,
};

describe('prepareStatusCodeBarChartsConfig', () => {
	beforeEach(() => jest.clearAllMocks());

	it('adds the click plugin with the response it reads', () => {
		const onClick = jest.fn();
		const { plugins } = prepareStatusCodeBarChartsConfig({
			...params,
			onClick,
		}).getConfig();

		expect(onClickPlugin).toHaveBeenCalledWith({
			onClick,
			apiResponse,
		});
		expect(plugins).toContainEqual({ name: 'onClickPlugin' });
	});

	it('leaves the click plugin out without onClick', () => {
		prepareStatusCodeBarChartsConfig(params);

		expect(onClickPlugin).not.toHaveBeenCalled();
	});
});
