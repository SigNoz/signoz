import type { ComponentProps } from 'react';
import { PANEL_TYPES } from 'constants/queryBuilder';
import { render, screen } from 'tests/test-utils';
import { AlertTypes } from 'types/api/alerts/alertTypes';
import type { QueryBuilderProps } from 'container/QueryBuilder/QueryBuilder.interfaces';
import type { useKeyboardHotkeys } from 'hooks/hotkeys/useKeyboardHotkeys';
import { EQueryType } from 'types/common/dashboard';
import { DataSource } from 'types/common/queryBuilder';
import type { IAppContext } from 'providers/App/types';

import QuerySection from '../QuerySection';

const mockQueryBuilderV2 = jest.fn() as jest.MockedFunction<
	(props: QueryBuilderProps) => void
>;

jest.mock('components/QueryBuilderV2/QueryBuilderV2', () => ({
	QueryBuilderV2: (props: QueryBuilderProps): JSX.Element => {
		mockQueryBuilderV2(props);
		return <div data-testid="query-builder-v2" />;
	},
}));

jest.mock('hooks/hotkeys/useKeyboardHotkeys', () => ({
	useKeyboardHotkeys: (): ReturnType<typeof useKeyboardHotkeys> => ({
		registerShortcut: jest.fn() as jest.MockedFunction<
			ReturnType<typeof useKeyboardHotkeys>['registerShortcut']
		>,
		deregisterShortcut: jest.fn() as jest.MockedFunction<
			ReturnType<typeof useKeyboardHotkeys>['deregisterShortcut']
		>,
	}),
}));

jest.mock('../ChQuerySection', () => ({
	__esModule: true,
	default: (): JSX.Element => <div data-testid="clickhouse-section" />,
}));

jest.mock('../PromqlSection', () => ({
	__esModule: true,
	default: (): JSX.Element => <div data-testid="promql-section" />,
}));

type QuerySectionProps = ComponentProps<typeof QuerySection>;

const renderQuerySection = (
	alertType: AlertTypes,
	queryCategory: EQueryType,
	appContextOverrides?: Partial<IAppContext>,
): void => {
	render(
		<QuerySection
			queryCategory={queryCategory}
			setQueryCategory={
				jest.fn() as jest.MockedFunction<QuerySectionProps['setQueryCategory']>
			}
			alertType={alertType}
			runQuery={jest.fn() as jest.MockedFunction<QuerySectionProps['runQuery']>}
			isLoadingQueries={false}
			handleCancelQuery={
				jest.fn() as jest.MockedFunction<QuerySectionProps['handleCancelQuery']>
			}
			panelType={PANEL_TYPES.TIME_SERIES}
			ruleId=""
		/>,
		undefined,
		{ appContextOverrides },
	);
};

describe('FormAlertRules QuerySection', () => {
	beforeEach(() => {
		jest.clearAllMocks();
	});

	it('shows only the AI Query Builder tab for an AI traces alert', () => {
		renderQuerySection(
			AlertTypes.AI_TRACES_BASED_ALERT,
			EQueryType.AI_QUERY_BUILDER,
		);

		expect(screen.getByTestId('ai-query-builder-tab')).toHaveTextContent(
			'AI Query Builder',
		);
		expect(screen.queryByTestId('query-builder-tab')).not.toBeInTheDocument();
		expect(screen.queryByTestId('clickhouse-tab')).not.toBeInTheDocument();
		expect(screen.queryByTestId('promql-tab')).not.toBeInTheDocument();
	});

	it('pins the AI Query Builder to traces', () => {
		renderQuerySection(
			AlertTypes.AI_TRACES_BASED_ALERT,
			EQueryType.AI_QUERY_BUILDER,
		);

		expect(screen.getByTestId('query-builder-v2')).toBeInTheDocument();
		expect(mockQueryBuilderV2).toHaveBeenLastCalledWith(
			expect.objectContaining({
				config: expect.objectContaining({
					initialDataSource: DataSource.TRACES,
					queryVariant: 'static',
				}),
				showTraceOperator: false,
			}),
		);
		expect(mockQueryBuilderV2.mock.lastCall?.[0]).not.toHaveProperty(
			'signalSourceChangeEnabled',
		);
	});

	it('keeps the traces alert tabs without the AI tab', () => {
		renderQuerySection(AlertTypes.TRACES_BASED_ALERT, EQueryType.QUERY_BUILDER);

		expect(screen.getByTestId('query-builder-tab')).toHaveTextContent(
			'Query Builder',
		);
		expect(screen.getByTestId('clickhouse-tab')).toHaveTextContent(
			'ClickHouse Query',
		);
		expect(screen.queryByTestId('ai-query-builder-tab')).not.toBeInTheDocument();
	});

	it('keeps the metrics alert tabs without the AI tab', () => {
		renderQuerySection(AlertTypes.METRICS_BASED_ALERT, EQueryType.QUERY_BUILDER);

		expect(screen.getByTestId('query-builder-tab')).toHaveTextContent(
			'Query Builder',
		);
		expect(screen.getByTestId('clickhouse-tab')).toHaveTextContent(
			'ClickHouse Query',
		);
		expect(screen.getByTestId('promql-tab')).toHaveTextContent('PromQL');
		expect(screen.queryByTestId('ai-query-builder-tab')).not.toBeInTheDocument();
	});

	it('offers the audit source on an install with audit logs', () => {
		renderQuerySection(AlertTypes.LOGS_BASED_ALERT, EQueryType.QUERY_BUILDER);

		expect(mockQueryBuilderV2).toHaveBeenLastCalledWith(
			expect.objectContaining({ logsSourceChangeEnabled: true }),
		);
	});

	it('hides the audit source on an install without audit logs', () => {
		renderQuerySection(AlertTypes.LOGS_BASED_ALERT, EQueryType.QUERY_BUILDER, {
			activeLicense: null,
		});

		expect(mockQueryBuilderV2).toHaveBeenLastCalledWith(
			expect.objectContaining({ logsSourceChangeEnabled: false }),
		);
	});
});
