import { useEffect, useRef, useState } from 'react';
import { Tabs } from '@signozhq/ui/tabs';
import type { TabsItemProps } from '@signozhq/ui/tabs';
import logEvent from 'api/common/logEvent';
import ConfigureIcon from 'assets/Integrations/ConfigureIcon';
import { CableCar, Group } from '@signozhq/icons';
import { INTEGRATION_TELEMETRY_EVENTS } from 'container/Integrations/constants';
import { IntegrationDetailedProps } from 'types/api/integrations/types';

import Configure from './IntegrationDetailContentTabs/Configure';
import DataCollected from './IntegrationDetailContentTabs/DataCollected';
import Overview from './IntegrationDetailContentTabs/Overview';

import './IntegrationDetailPage.styles.scss';

interface IntegrationDetailContentProps {
	activeDetailTab: string;
	integrationData: IntegrationDetailedProps;
	integrationId: string;
	setActiveDetailTab: React.Dispatch<React.SetStateAction<string | null>>;
}

function IntegrationDetailContent(
	props: IntegrationDetailContentProps,
): JSX.Element {
	const { activeDetailTab, integrationData, integrationId, setActiveDetailTab } =
		props;
	// A tab unmounts its content, so what must outlive a visit to another tab is here.
	const [selectedConfigStep, setSelectedConfigStep] = useState(0);
	const hasLoggedConfigure = useRef(false);

	useEffect(() => {
		if (activeDetailTab !== 'configuration' || hasLoggedConfigure.current) {
			return;
		}
		hasLoggedConfigure.current = true;
		logEvent(
			INTEGRATION_TELEMETRY_EVENTS.INTEGRATIONS_DETAIL_CONFIGURE_INSTRUCTION,
			{ integration: integrationId },
		);
	}, [activeDetailTab, integrationId]);

	const items: TabsItemProps[] = [
		{
			key: 'overview',
			label: 'Overview',
			prefixIcon: <CableCar size={14} />,
			children: (
				<Overview
					categories={integrationData.categories}
					assets={integrationData.assets}
					overviewContent={integrationData.overview}
				/>
			),
		},
		{
			key: 'configuration',
			label: 'Configure',
			prefixIcon: <ConfigureIcon />,
			children: (
				<Configure
					configuration={integrationData.configuration}
					integrationId={integrationId}
					selectedStep={selectedConfigStep}
					onSelectStep={setSelectedConfigStep}
				/>
			),
		},
		{
			key: 'dataCollected',
			label: 'Data Collected',
			prefixIcon: <Group size={14} />,
			children: (
				<DataCollected
					logsData={integrationData.data_collected.logs}
					metricsData={integrationData.data_collected.metrics}
				/>
			),
		},
	];
	return (
		<div className="integration-detail-container">
			<Tabs
				variant="primary"
				orientation="horizontal"
				alignment="start"
				value={activeDetailTab}
				items={items}
				onChange={setActiveDetailTab}
			/>
		</div>
	);
}

export default IntegrationDetailContent;
