import { render, screen, userEvent } from 'tests/test-utils';
import { ALL_SELECTED_VALUE } from 'container/CreateAlert/constants';
import * as createAlertContext from 'container/CreateAlert/context';
import {
	INITIAL_ALERT_THRESHOLD_STATE,
	INITIAL_NOTIFICATION_SETTINGS_STATE,
} from 'container/CreateAlert/context/constants';
import { createMockAlertContextState } from 'container/CreateAlert/EvaluationSettings/__tests__/testUtils';
import {
	initialQueriesMap,
	initialQueryAIWithType,
	PANEL_TYPES,
} from 'constants/queryBuilder';
import { getActiveBuilder } from 'lib/query/builderSlot';
import type { Query } from 'types/api/queryBuilder/queryBuilderData';
import { EQueryType } from 'types/common/dashboard';

import MultipleNotifications from '../MultipleNotifications';

jest.mock('uplot', () => {
	const paths = {
		spline: jest.fn(),
		bars: jest.fn(),
	};
	const uplotMock = jest.fn(() => ({
		paths,
	}));
	return {
		paths,
		default: uplotMock,
	};
});
jest.mock('hooks/queryBuilder/useQueryBuilder', () => ({
	useQueryBuilder: jest.fn(),
}));
jest.mock('hooks/queryBuilder/useGetQueryRange', () => ({
	useGetQueryRange: jest.fn(),
}));

const TEST_QUERY = 'test-query';
const TEST_QUERY_2 = 'test-query-2';
const TEST_GROUP_BY_FIELDS = [{ key: 'service' }, { key: 'environment' }];
const TRUE = 'true';
const FALSE = 'false';
const COMBOBOX_ROLE = 'combobox';
const ARIA_DISABLED_ATTR = 'aria-disabled';
const mockSetNotificationSettings = jest.fn();
const mockUseQueryBuilder = {
	currentQuery: {
		builder: {
			queryData: [
				{
					queryName: TEST_QUERY,
					groupBy: [],
				},
			],
		},
	},
	stagedQuery: null,
	panelType: PANEL_TYPES.TIME_SERIES,
};

const PROMQL_GROUPING_LABELS = ['job', 'instance'];
const CLICKHOUSE_GROUPING_LABELS = ['service', 'endpoint'];

const createExpressionQuery = (
	queryType: EQueryType.PROM | EQueryType.CLICKHOUSE,
): Query => ({
	...initialQueriesMap.metrics,
	queryType,
	promql: [
		{
			name: 'A',
			query: 'sum by (job, instance) (up)',
			legend: '',
			disabled: false,
		},
	],
	clickhouse_sql: [
		{
			name: 'A',
			query:
				'SELECT service, endpoint, count() FROM traces GROUP BY service, endpoint',
			legend: '',
			disabled: false,
		},
	],
});

const createQueryRangeResponse = (
	labelKeys: string[],
): {
	data: {
		payload: {
			data: {
				result: Array<{
					metric: Record<string, string>;
					queryName: string;
					values: [];
				}>;
				newResult: {
					data: {
						result: Array<{
							queryName: string;
							series: Array<{ labels: Record<string, string> }>;
						}>;
					};
				};
			};
		};
	};
} => {
	const labels = Object.fromEntries(labelKeys.map((key) => [key, `${key}-1`]));
	return {
		data: {
			payload: {
				data: {
					result: [
						{
							metric: labels,
							queryName: 'A',
							values: [],
						},
					],
					newResult: {
						data: {
							result: [
								{
									queryName: 'A',
									series: [{ labels }],
								},
							],
						},
					},
				},
			},
		},
	};
};

const initialAlertThresholdState = createMockAlertContextState().thresholdState;
jest.spyOn(createAlertContext, 'useCreateAlertState').mockReturnValue(
	createMockAlertContextState({
		thresholdState: {
			...initialAlertThresholdState,
			selectedQuery: TEST_QUERY,
		},
		setNotificationSettings: mockSetNotificationSettings,
	}),
);

describe('MultipleNotifications', () => {
	const { useQueryBuilder } = jest.requireMock(
		'hooks/queryBuilder/useQueryBuilder',
	);
	const { useGetQueryRange } = jest.requireMock(
		'hooks/queryBuilder/useGetQueryRange',
	);

	beforeEach(() => {
		jest.clearAllMocks();
		useQueryBuilder.mockReturnValue(mockUseQueryBuilder);
		useGetQueryRange.mockReturnValue({ data: undefined });
		jest.spyOn(createAlertContext, 'useCreateAlertState').mockReturnValue(
			createMockAlertContextState({
				thresholdState: {
					...initialAlertThresholdState,
					selectedQuery: TEST_QUERY,
				},
				setNotificationSettings: mockSetNotificationSettings,
			}),
		);
	});

	it('should render the multiple notifications component with no grouping fields and disabled input by default', () => {
		render(<MultipleNotifications />);
		expect(screen.getByText('Group alerts by')).toBeInTheDocument();
		expect(
			screen.getByText(
				'Combine alerts with the same field values into a single notification.',
			),
		).toBeInTheDocument();
		expect(screen.getByText('No grouping fields available')).toBeInTheDocument();
		const select = screen.getByRole(COMBOBOX_ROLE);
		expect(select).toHaveAttribute(ARIA_DISABLED_ATTR, TRUE);
	});

	it('should render the multiple notifications component with grouping fields and enabled input when space aggregation options are set', () => {
		useQueryBuilder.mockReturnValue({
			currentQuery: {
				builder: {
					queryData: [
						{
							queryName: TEST_QUERY,
							groupBy: TEST_GROUP_BY_FIELDS,
						},
					],
				},
			},
		});
		render(<MultipleNotifications />);

		expect(
			screen.getByText(
				'Empty = all matching alerts combined into one notification',
			),
		).toBeInTheDocument();
		const select = screen.getByRole(COMBOBOX_ROLE);
		expect(select).toHaveAttribute(ARIA_DISABLED_ATTR, FALSE);
	});

	it('should render the multiple notifications component with grouping fields and enabled input when space aggregation options are set and multiple notifications are enabled', () => {
		useQueryBuilder.mockReturnValue({
			currentQuery: {
				builder: {
					queryData: [
						{
							queryName: TEST_QUERY,
							groupBy: TEST_GROUP_BY_FIELDS,
						},
					],
				},
			},
		});
		jest.spyOn(createAlertContext, 'useCreateAlertState').mockReturnValue(
			createMockAlertContextState({
				thresholdState: {
					...INITIAL_ALERT_THRESHOLD_STATE,
					selectedQuery: TEST_QUERY,
				},
				notificationSettings: {
					...INITIAL_NOTIFICATION_SETTINGS_STATE,
					multipleNotifications: ['service', 'environment'],
				},
				setNotificationSettings: mockSetNotificationSettings,
			}),
		);

		render(<MultipleNotifications />);

		expect(
			screen.getByText('Alerts with same service, environment will be grouped'),
		).toBeInTheDocument();
		const select = screen.getByRole(COMBOBOX_ROLE);
		expect(select).toHaveAttribute(ARIA_DISABLED_ATTR, FALSE);
	});

	it('should list grouping labels from a PromQL query range result', async () => {
		const user = userEvent.setup();
		const promQuery = createExpressionQuery(EQueryType.PROM);
		useQueryBuilder.mockReturnValue({
			currentQuery: promQuery,
			stagedQuery: promQuery,
			panelType: PANEL_TYPES.TIME_SERIES,
		});
		useGetQueryRange.mockReturnValue(
			createQueryRangeResponse(PROMQL_GROUPING_LABELS),
		);

		render(<MultipleNotifications />);

		const select = screen.getByRole(COMBOBOX_ROLE);
		expect(select).toHaveAttribute(ARIA_DISABLED_ATTR, FALSE);
		await user.click(select);
		expect(
			screen
				.getAllByTestId('multiple-notifications-select-option')
				.map((option) => option.textContent),
		).toStrictEqual(['All', 'job', 'instance']);
	});

	it('should list grouping labels from a ClickHouse query range result', async () => {
		const user = userEvent.setup();
		const clickHouseQuery = createExpressionQuery(EQueryType.CLICKHOUSE);
		useQueryBuilder.mockReturnValue({
			currentQuery: clickHouseQuery,
			stagedQuery: clickHouseQuery,
			panelType: PANEL_TYPES.TIME_SERIES,
		});
		useGetQueryRange.mockReturnValue(
			createQueryRangeResponse(CLICKHOUSE_GROUPING_LABELS),
		);

		render(<MultipleNotifications />);

		const select = screen.getByRole(COMBOBOX_ROLE);
		expect(select).toHaveAttribute(ARIA_DISABLED_ATTR, FALSE);
		await user.click(select);
		expect(
			screen
				.getAllByTestId('multiple-notifications-select-option')
				.map((option) => option.textContent),
		).toStrictEqual(['All', 'service', 'endpoint']);
	});

	it('should list the group by fields of an AI query', async () => {
		const user = userEvent.setup();
		const aiBuilder = getActiveBuilder(initialQueryAIWithType);
		const aiQuery: Query = {
			...initialQueryAIWithType,
			builder_ai_query: {
				...aiBuilder,
				queryData: [
					{
						...aiBuilder.queryData[0],
						queryName: TEST_QUERY,
						groupBy: [{ key: 'gen_ai.request.model', type: 'tag' }],
					},
				],
			},
		};
		useQueryBuilder.mockReturnValue({ currentQuery: aiQuery });

		render(<MultipleNotifications />);

		const select = screen.getByRole(COMBOBOX_ROLE);
		expect(select).toHaveAttribute(ARIA_DISABLED_ATTR, FALSE);
		await user.click(select);
		expect(
			screen
				.getAllByTestId('multiple-notifications-select-option')
				.map((option) => option.textContent),
		).toStrictEqual(['All', 'gen_ai.request.model']);
	});

	it('should render unique group by options from all queries', async () => {
		useQueryBuilder.mockReturnValue({
			currentQuery: {
				builder: {
					queryData: [
						{
							queryName: 'test-query-1',
							groupBy: [{ key: 'http.status_code' }],
						},
						{
							queryName: TEST_QUERY_2,
							groupBy: [{ key: 'service' }],
						},
					],
				},
			},
		});

		render(<MultipleNotifications />);

		const select = screen.getByRole(COMBOBOX_ROLE);
		await userEvent.click(select);

		expect(
			screen.getByRole('option', { name: 'http.status_code' }),
		).toBeInTheDocument();
	});

	it('selecting the "all" option shows correct group by description', () => {
		useQueryBuilder.mockReturnValue({
			currentQuery: {
				builder: {
					queryData: [
						{
							queryName: TEST_QUERY_2,
							groupBy: [{ key: 'service' }],
						},
					],
				},
			},
		});
		jest.spyOn(createAlertContext, 'useCreateAlertState').mockReturnValue(
			createMockAlertContextState({
				notificationSettings: {
					...INITIAL_NOTIFICATION_SETTINGS_STATE,
					multipleNotifications: [ALL_SELECTED_VALUE],
				},
			}),
		);

		render(<MultipleNotifications />);

		expect(
			screen.getByText('All = grouping of alerts is disabled'),
		).toBeInTheDocument();
	});

	it('selecting "all" option should disable selection of other options', async () => {
		useQueryBuilder.mockReturnValue({
			currentQuery: {
				builder: {
					queryData: [
						{
							queryName: TEST_QUERY_2,
							groupBy: [{ key: 'service' }],
						},
					],
				},
			},
		});
		jest.spyOn(createAlertContext, 'useCreateAlertState').mockReturnValue(
			createMockAlertContextState({
				notificationSettings: {
					...INITIAL_NOTIFICATION_SETTINGS_STATE,
					multipleNotifications: [ALL_SELECTED_VALUE],
				},
			}),
		);

		render(<MultipleNotifications />);

		const select = screen.getByRole(COMBOBOX_ROLE);
		await userEvent.click(select);

		const serviceOption = screen.getAllByTestId(
			'multiple-notifications-select-option',
		);
		expect(serviceOption).toHaveLength(2);
		expect(serviceOption[0]).not.toHaveClass('ant-select-item-option-disabled');
		expect(serviceOption[1]).toHaveClass('ant-select-item-option-disabled');
	});

	it('selecting "all" option should remove all other selected options', async () => {
		useQueryBuilder.mockReturnValue({
			currentQuery: {
				builder: {
					queryData: [
						{
							queryName: TEST_QUERY_2,
							groupBy: [{ key: 'service' }],
						},
					],
				},
			},
		});
		jest.spyOn(createAlertContext, 'useCreateAlertState').mockReturnValue(
			createMockAlertContextState({
				notificationSettings: {
					...INITIAL_NOTIFICATION_SETTINGS_STATE,
					multipleNotifications: ['service'],
				},
				setNotificationSettings: mockSetNotificationSettings,
			}),
		);

		render(<MultipleNotifications />);
		const select = screen.getByRole(COMBOBOX_ROLE);
		await userEvent.click(select);

		const serviceOption = screen.getAllByTestId(
			'multiple-notifications-select-option',
		);
		expect(serviceOption).toHaveLength(2);
		await userEvent.click(serviceOption[0]);
		expect(mockSetNotificationSettings).toHaveBeenCalledWith({
			type: 'SET_MULTIPLE_NOTIFICATIONS',
			payload: [ALL_SELECTED_VALUE],
		});
	});
});
