import { useEffect, useMemo, useState } from 'react';
import { Color } from '@signozhq/design-tokens';
import { Button, Tabs, Tooltip } from 'antd';
import { Typography } from '@signozhq/ui/typography';
import logEvent from 'api/common/logEvent';
import PromQLIcon from 'assets/Dashboard/PromQl';
import { QueryBuilderV2 } from 'components/QueryBuilderV2/QueryBuilderV2';
import { isScalarPanelType } from 'components/QueryBuilderV2/QueryV2/panelTypes';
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
import './QuerySection.styles.scss';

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

	const tabs = [
		{
			label: (
				<Tooltip title="Query Builder">
					<Button className="nav-btns" data-testid="query-builder-tab">
						<Atom size={14} />
						<Typography
							variant="paragraph"
							size="base"
							weight="regular"
							color="inherit"
							as="span"
							textOverflow="wrap"
						>
							Query Builder
						</Typography>
					</Button>
				</Tooltip>
			),
			key: EQueryType.QUERY_BUILDER,
		},
		{
			label: (
				<Tooltip
					title={
						isAnomalyDetection
							? anomalyDisabledTooltip(ANOMALY_QUERY_SUPPORT_CLICKHOUSE_ISSUE)
							: 'ClickHouse'
					}
				>
					<Button
						className="nav-btns"
						disabled={isAnomalyDetection}
						data-testid="clickhouse-tab"
					>
						<Terminal size={14} />
						<Typography
							variant="paragraph"
							size="base"
							weight="regular"
							color="inherit"
							as="span"
							textOverflow="wrap"
						>
							ClickHouse Query
						</Typography>
					</Button>
				</Tooltip>
			),
			key: EQueryType.CLICKHOUSE,
			disabled: isAnomalyDetection,
		},
	];

	const aiTabs = [
		{
			label: (
				<Tooltip title="AI Query Builder">
					<Button className="nav-btns" data-testid="ai-query-builder-tab">
						<Brain size={14} />
						<Typography
							variant="paragraph"
							size="base"
							weight="regular"
							color="inherit"
							as="span"
							textOverflow="wrap"
						>
							AI Query Builder
						</Typography>
					</Button>
				</Tooltip>
			),
			key: EQueryType.AI_QUERY_BUILDER,
		},
	];

	useEffect(() => {
		if (isAnomalyDetection && queryCategory !== EQueryType.QUERY_BUILDER) {
			setQueryCategory(EQueryType.QUERY_BUILDER);
			setCurrentTab(EQueryType.QUERY_BUILDER);
		}
	}, [isAnomalyDetection, queryCategory, setQueryCategory]);

	// PromQL only yields series, so a table or number rule cannot use it
	const isScalarPanel = isScalarPanelType(panelType);
	useEffect(() => {
		if (isScalarPanel && queryCategory === EQueryType.PROM) {
			setQueryCategory(EQueryType.QUERY_BUILDER);
			setCurrentTab(EQueryType.QUERY_BUILDER);
		}
	}, [isScalarPanel, queryCategory, setQueryCategory]);

	const items = useMemo(
		() =>
			[
				{
					label: (
						<Tooltip title="Query Builder">
							<Button className="nav-btns" data-testid="query-builder-tab">
								<Atom size={14} />
								<Typography
									variant="paragraph"
									size="base"
									weight="regular"
									color="inherit"
									as="span"
									textOverflow="wrap"
								>
									Query Builder
								</Typography>
							</Button>
						</Tooltip>
					),
					key: EQueryType.QUERY_BUILDER,
				},
				{
					label: (
						<Tooltip
							title={
								isAnomalyDetection
									? anomalyDisabledTooltip(ANOMALY_QUERY_SUPPORT_CLICKHOUSE_ISSUE)
									: 'ClickHouse'
							}
						>
							<Button
								className="nav-btns"
								disabled={isAnomalyDetection}
								data-testid="clickhouse-tab"
							>
								<Terminal size={14} />
								<Typography
									variant="paragraph"
									size="base"
									weight="regular"
									color="inherit"
									as="span"
									textOverflow="wrap"
								>
									ClickHouse Query
								</Typography>
							</Button>
						</Tooltip>
					),
					key: EQueryType.CLICKHOUSE,
					disabled: isAnomalyDetection,
				},
				{
					label: (
						<Tooltip
							title={
								isAnomalyDetection
									? anomalyDisabledTooltip(ANOMALY_QUERY_SUPPORT_PROMQL_ISSUE)
									: 'PromQL'
							}
						>
							<Button
								className="nav-btns"
								disabled={isAnomalyDetection}
								data-testid="promql-tab"
							>
								<PromQLIcon
									fillColor={isDarkMode ? Color.BG_VANILLA_200 : Color.BG_INK_300}
								/>
								<Typography
									variant="paragraph"
									size="base"
									weight="regular"
									color="inherit"
									as="span"
									textOverflow="wrap"
								>
									PromQL
								</Typography>
							</Button>
						</Tooltip>
					),
					key: EQueryType.PROM,
					disabled: isAnomalyDetection,
				},
			].filter((item) => !(isScalarPanel && item.key === EQueryType.PROM)),
		[isDarkMode, isAnomalyDetection, isScalarPanel, anomalyDisabledTooltip],
	);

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
					<div className="alert-tabs">
						<Tabs
							type="card"
							style={{ width: '100%', padding: '0px 8px' }}
							defaultActiveKey={currentTab}
							activeKey={currentTab}
							onChange={handleQueryCategoryChange}
							tabBarExtraContent={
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
					<div className="alert-tabs">
						<Tabs
							type="card"
							style={{ width: '100%', padding: '0px 8px' }}
							defaultActiveKey={currentTab}
							activeKey={currentTab}
							onChange={handleQueryCategoryChange}
							tabBarExtraContent={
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
