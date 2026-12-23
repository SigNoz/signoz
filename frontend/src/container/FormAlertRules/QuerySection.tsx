import { useEffect, useState } from 'react';
import { Color } from '@signozhq/design-tokens';
import { Tabs, type TabsItemProps } from '@signozhq/ui/tabs';
import { Typography } from '@signozhq/ui/typography';
import logEvent from 'api/common/logEvent';
import PromQLIcon from 'assets/Dashboard/PromQl';
import { QueryBuilderV2 } from 'components/QueryBuilderV2/QueryBuilderV2';
import { ALERTS_DATA_SOURCE_MAP } from 'constants/alerts';
import { PANEL_TYPES } from 'constants/queryBuilder';
import { QBShortcuts } from 'constants/shortcuts/QBShortcuts';
import RunQueryBtn from 'container/QueryBuilder/components/RunQueryBtn/RunQueryBtn';
import { useKeyboardHotkeys } from 'hooks/hotkeys/useKeyboardHotkeys';
import { useIsAuditLogsAvailable } from 'hooks/auditLogs/useIsAuditLogsAvailable';
import { useIsDarkMode } from 'hooks/useDarkMode';
import { isEmpty } from 'lodash-es';
import { Atom, Brain, Terminal } from '@signozhq/icons';
import { AlertTypes } from 'types/api/alerts/alertTypes';
import { EQueryType } from 'types/common/dashboard';

import AIQuerySection from './AIQuerySection';
import ChQuerySection from './ChQuerySection';
import PromqlSection from './PromqlSection';

import styles from './QuerySection.module.scss';

const ANOMALY_QUERY_SUPPORT_CLICKHOUSE_ISSUE =
	'https://github.com/SigNoz/signoz/issues/11034';

const ANOMALY_QUERY_SUPPORT_PROMQL_ISSUE =
	'https://github.com/SigNoz/signoz/issues/11036';

function QuerySection({
	queryCategory,
	setQueryCategory,
	alertType,
	runQuery,
	isLoadingQueries,
	handleCancelQuery,
	panelType,
	ruleId,
	isAnomalyDetection,
}: QuerySectionProps): JSX.Element {
	const [currentTab, setCurrentTab] = useState(queryCategory);
	const [signalSource, setSignalSource] = useState<string>('metrics');
	const isAuditLogsAvailable = useIsAuditLogsAvailable();

	const handleQueryCategoryChange = (queryType: string): void => {
		setQueryCategory(queryType as EQueryType);
		setCurrentTab(queryType as EQueryType);
	};

	const renderPromqlUI = (): JSX.Element => <PromqlSection />;

	const renderChQueryUI = (): JSX.Element => (
		<ChQuerySection alertType={alertType} />
	);

	const isDarkMode = useIsDarkMode();

	const handleSignalSourceChange = (value: string): void => {
		setSignalSource(value);
	};

	const renderMetricUI = (): JSX.Element => (
		<QueryBuilderV2
			panelType={panelType}
			config={{
				queryVariant: 'static',
				initialDataSource: ALERTS_DATA_SOURCE_MAP[alertType],
				signalSource: signalSource === 'meter' ? 'meter' : '',
			}}
			showTraceOperator={alertType === AlertTypes.TRACES_BASED_ALERT}
			showFunctions={alertType === AlertTypes.LOGS_BASED_ALERT}
			onSignalSourceChange={handleSignalSourceChange}
			signalSourceChangeEnabled
			logsSourceChangeEnabled={isAuditLogsAvailable}
		/>
	);

	const anomalyDisabledTooltip = (url: string): JSX.Element => (
		<span>
			Coming soon for anomaly detection.{' '}
			<span style={{ color: 'inherit', textDecoration: 'underline' }}>
				<Typography.Link
					variant="paragraph"
					size="base"
					weight="regular"
					textOverflow="wrap"
					href={url}
					target="_blank"
				>
					Leave a thumbs-up
				</Typography.Link>
			</span>{' '}
			to help us prioritize!
		</span>
	);

	const aiTabs: TabsItemProps[] = [
		{
			label: 'AI Query Builder',
			key: EQueryType.AI_QUERY_BUILDER,
			prefixIcon: <Brain size={14} />,
			testId: 'ai-query-builder-tab',
			children: null,
		},
	];

	useEffect(() => {
		if (isAnomalyDetection && queryCategory !== EQueryType.QUERY_BUILDER) {
			setQueryCategory(EQueryType.QUERY_BUILDER);
			setCurrentTab(EQueryType.QUERY_BUILDER);
		}
	}, [isAnomalyDetection, queryCategory, setQueryCategory]);

	const tabs: TabsItemProps[] = [
		{
			label: 'Query Builder',
			key: EQueryType.QUERY_BUILDER,
			prefixIcon: <Atom size={14} />,
			testId: 'query-builder-tab',
			children: null,
		},
		{
			label: 'ClickHouse Query',
			key: EQueryType.CLICKHOUSE,
			prefixIcon: <Terminal size={14} />,
			testId: 'clickhouse-tab',
			children: null,
			disabled: !!isAnomalyDetection,
			disabledTooltip: anomalyDisabledTooltip(
				ANOMALY_QUERY_SUPPORT_CLICKHOUSE_ISSUE,
			),
		},
	];

	const items: TabsItemProps[] = [
		...tabs,
		{
			label: 'PromQL',
			key: EQueryType.PROM,
			prefixIcon: (
				<PromQLIcon
					fillColor={isDarkMode ? Color.BG_VANILLA_200 : Color.BG_INK_300}
				/>
			),
			testId: 'promql-tab',
			children: null,
			disabled: !!isAnomalyDetection,
			disabledTooltip: anomalyDisabledTooltip(ANOMALY_QUERY_SUPPORT_PROMQL_ISSUE),
		},
	];

	const { registerShortcut, deregisterShortcut } = useKeyboardHotkeys();

	useEffect(() => {
		registerShortcut(QBShortcuts.StageAndRunQuery, runQuery);

		return (): void => {
			deregisterShortcut(QBShortcuts.StageAndRunQuery);
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [runQuery]);

	const renderTabs = (typ: AlertTypes): JSX.Element | null => {
		switch (typ) {
			case AlertTypes.TRACES_BASED_ALERT:
			case AlertTypes.LOGS_BASED_ALERT:
			case AlertTypes.EXCEPTIONS_BASED_ALERT:
			case AlertTypes.AI_TRACES_BASED_ALERT:
				return (
					<div className={styles.tabs}>
						<Tabs
							variant="secondary"
							orientation="horizontal"
							alignment="start"
							noTabContentPadding
							value={currentTab}
							onChange={handleQueryCategoryChange}
							tabBarEndContent={
								<span style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
									<RunQueryBtn
										onStageRunQuery={(): void => {
											runQuery();
											logEvent('Alert: Stage and run query', {
												dataSource: ALERTS_DATA_SOURCE_MAP[alertType],
												isNewRule: !ruleId || isEmpty(ruleId),
												ruleId,
												queryType: queryCategory,
											});
										}}
										handleCancelQuery={handleCancelQuery}
										isLoadingQueries={isLoadingQueries}
									/>
								</span>
							}
							items={typ === AlertTypes.AI_TRACES_BASED_ALERT ? aiTabs : tabs}
						/>
					</div>
				);
			case AlertTypes.METRICS_BASED_ALERT:
			default:
				return (
					<div className={styles.tabs}>
						<Tabs
							variant="secondary"
							orientation="horizontal"
							alignment="start"
							noTabContentPadding
							value={currentTab}
							onChange={handleQueryCategoryChange}
							tabBarEndContent={
								<span style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
									<RunQueryBtn
										onStageRunQuery={runQuery}
										handleCancelQuery={handleCancelQuery}
										isLoadingQueries={isLoadingQueries}
									/>
								</span>
							}
							items={items}
						/>
					</div>
				);
		}
	};
	const renderQuerySection = (c: EQueryType): JSX.Element | null => {
		if (c === EQueryType.PROM && !isAnomalyDetection) {
			return renderPromqlUI();
		}
		if (c === EQueryType.CLICKHOUSE && !isAnomalyDetection) {
			return renderChQueryUI();
		}
		if (c === EQueryType.QUERY_BUILDER) {
			return renderMetricUI();
		}
		if (c === EQueryType.AI_QUERY_BUILDER) {
			return <AIQuerySection panelType={panelType} />;
		}
		return null;
	};

	return (
		<div className={styles.container}>
			<div>{renderTabs(alertType)}</div>
			{renderQuerySection(currentTab)}
		</div>
	);
}

interface QuerySectionProps {
	queryCategory: EQueryType;
	setQueryCategory: (n: EQueryType) => void;
	alertType: AlertTypes;
	runQuery: VoidFunction;
	isLoadingQueries: boolean;
	handleCancelQuery: () => void;
	panelType: PANEL_TYPES;
	ruleId: string;
	isAnomalyDetection?: boolean;
}

QuerySection.defaultProps = {
	isAnomalyDetection: false,
};

export default QuerySection;
