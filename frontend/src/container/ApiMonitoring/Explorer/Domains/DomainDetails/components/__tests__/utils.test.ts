import onClickPlugin from 'lib/uPlotLib/plugins/onClickPlugin';
import type { MetricRangePayloadProps } from 'types/api/metrics/getQueryRange';
import type { Query } from 'types/api/queryBuilder/queryBuilderData';

import { prepareStatusCodeBarChartsConfig } from '../utils';

jest.mock('lib/uPlotLib/plugins/onClickPlugin', () => ({
	__esModule: true,
	default: jest.fn().mockReturnValue({ name: 'onClickPlugin' }),
}));

const params = {
	timezone: { name: 'UTC', value: 'UTC', offset: 'UTC', searchIndex: 'UTC' },
	isDarkMode: true,
	query: {} as Query,
	onDragSelect: jest.fn(),
	apiResponse: {
		data: { result: [], resultType: 'matrix' },
	} as unknown as MetricRangePayloadProps,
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
			apiResponse: params.apiResponse,
		});
		expect(plugins).toContainEqual({ name: 'onClickPlugin' });
	});

	it('leaves the click plugin out without onClick', () => {
		prepareStatusCodeBarChartsConfig(params);

		expect(onClickPlugin).not.toHaveBeenCalled();
	});
});
