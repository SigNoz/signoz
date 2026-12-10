import { Tabs, TabsProps } from 'antd';
import { buildRoutePath } from 'lib/router/buildRoutePath';
import { useAppParams } from 'lib/router/useAppParams';
import { QueryParams } from 'constants/query';
import ROUTES from 'constants/routes';
import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';
import DBCall from 'container/MetricsApplication/Tabs/DBCall';
import External from 'container/MetricsApplication/Tabs/External';
import Overview from 'container/MetricsApplication/Tabs/Overview';
import ResourceAttributesFilter from 'container/ResourceAttributesFilter';
import { useSafeNavigate } from 'hooks/useSafeNavigate';
import useUrlQuery from 'hooks/useUrlQuery';

import ApDexApplication from './ApDex/ApDexApplication';
import { MetricsApplicationTab, TAB_KEY_VS_LABEL } from './types';
import useMetricsApplicationTabKey from './useMetricsApplicationTabKey';

import './MetricsApplication.styles.scss';

const ASSISTANT_VIEWS = new Map<string, string>([
	[MetricsApplicationTab.OVER_METRICS, 'overview'],
	[MetricsApplicationTab.DB_CALL_METRICS, 'db_calls'],
	[MetricsApplicationTab.EXTERNAL_METRICS, 'external_calls'],
]);

function MetricsApplication(): JSX.Element {
	const { servicename } = useAppParams<'servicename'>();

	const activeKey = useMetricsApplicationTabKey();

	useAssistantContext({
		root: { kind: 'service', resourceId: servicename },
		tab: ASSISTANT_VIEWS.get(activeKey) ?? null,
	});

	const urlQuery = useUrlQuery();
	const { safeNavigate } = useSafeNavigate();

	const items: TabsProps['items'] = [
		{
			label: (
				<span data-testid="metrics-application-tab-overview">
					{TAB_KEY_VS_LABEL[MetricsApplicationTab.OVER_METRICS]}
				</span>
			),
			key: MetricsApplicationTab.OVER_METRICS,
			children: <Overview />,
		},
		{
			label: (
				<span data-testid="metrics-application-tab-db-calls">
					{TAB_KEY_VS_LABEL[MetricsApplicationTab.DB_CALL_METRICS]}
				</span>
			),
			key: MetricsApplicationTab.DB_CALL_METRICS,
			children: <DBCall />,
		},
		{
			label: (
				<span data-testid="metrics-application-tab-external">
					{TAB_KEY_VS_LABEL[MetricsApplicationTab.EXTERNAL_METRICS]}
				</span>
			),
			key: MetricsApplicationTab.EXTERNAL_METRICS,
			children: <External />,
		},
	];

	const onTabChange = (tab: string): void => {
		urlQuery.set(QueryParams.tab, tab);
		safeNavigate(
			`${buildRoutePath(ROUTES.SERVICE_METRICS, { servicename })}?${urlQuery.toString()}`,
		);
	};

	return (
		<div className="metrics-application-container">
			<ResourceAttributesFilter />
			<ApDexApplication />
			<Tabs
				items={items}
				activeKey={activeKey}
				className="service-route-tab"
				destroyInactiveTabPane
				onChange={onTabChange}
			/>
		</div>
	);
}

export default MetricsApplication;
