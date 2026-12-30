import { KnownContextTargetKindDTO } from '@signozhq/noz-client';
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
import { buildUrl } from 'lib/urlParams/url';
import { getUnstableCurrentUrl } from 'utils/getUnstableCurrentUrl';

import ApDexApplication from './ApDex/ApDexApplication';
import { ASSISTANT_VIEWS } from './constants';
import { MetricsApplicationTab, TAB_KEY_VS_LABEL } from './types';
import useMetricsApplicationTabKey from './useMetricsApplicationTabKey';

import './MetricsApplication.styles.scss';

function MetricsApplication(): JSX.Element {
	const { servicename } = useAppParams<'servicename'>();

	const activeKey = useMetricsApplicationTabKey();

	useAssistantContext({
		root: { kind: KnownContextTargetKindDTO.service, resourceId: servicename },
		tab: ASSISTANT_VIEWS[activeKey],
	});

	const { safeNavigate } = useSafeNavigate();

	const items: TabsProps['items'] = [
		{
			label: TAB_KEY_VS_LABEL[MetricsApplicationTab.OVER_METRICS],
			key: MetricsApplicationTab.OVER_METRICS,
			children: <Overview />,
		},
		{
			label: TAB_KEY_VS_LABEL[MetricsApplicationTab.DB_CALL_METRICS],
			key: MetricsApplicationTab.DB_CALL_METRICS,
			children: <DBCall />,
		},
		{
			label: TAB_KEY_VS_LABEL[MetricsApplicationTab.EXTERNAL_METRICS],
			key: MetricsApplicationTab.EXTERNAL_METRICS,
			children: <External />,
		},
	];

	const onTabChange = (tab: string): void => {
		const url = getUnstableCurrentUrl();
		url.query.set(QueryParams.tab, tab);
		safeNavigate(
			buildUrl(buildRoutePath(ROUTES.SERVICE_METRICS, { servicename }), url),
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
