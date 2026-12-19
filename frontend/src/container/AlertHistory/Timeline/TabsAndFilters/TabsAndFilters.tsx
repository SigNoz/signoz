import { useMemo } from 'react';
import { Color } from '@signozhq/design-tokens';
import { Tooltip } from '@signozhq/ui/tooltip';
import { TimelineFilter, TimelineTab } from 'container/AlertHistory/types';
import { useIsNotificationTemplateEnabled } from 'hooks/useIsNotificationTemplateEnabled';
import { useAppLocation } from 'lib/router/useAppLocation';
import { navigate } from 'lib/router/navigation';
import { Info } from '@signozhq/icons';
import Tabs2 from 'periscope/components/Tabs2';
import { getUnstableCurrentSearchParams } from 'utils/getUnstableCurrentSearchParams';

import './TabsAndFilters.styles.scss';

function ComingSoon(): JSX.Element {
	return (
		<div className="coming-soon">
			<div className="coming-soon__text">Coming Soon</div>
			<div className="coming-soon__icon">
				<Info size={10} color={Color.BG_SIENNA_400} />
			</div>
		</div>
	);
}
export const OVERALL_STATUS_HINT =
	'Firing while at least one series fires; resolved only when every series has resolved.';

function TimelineTabs(): JSX.Element {
	const shouldExplainOverallStatus = useIsNotificationTemplateEnabled();
	const tabs = [
		{
			value: TimelineTab.OVERALL_STATUS,
			label: shouldExplainOverallStatus ? (
				<Tooltip title={OVERALL_STATUS_HINT}>
					<div className="overall-status" data-testid="timeline-overall-status-hint">
						Overall Status
						<Info size={12} />
					</div>
				</Tooltip>
			) : (
				'Overall Status'
			),
			testId: 'timeline-tab-overall-status',
		},
		{
			value: TimelineTab.TOP_5_CONTRIBUTORS,
			label: (
				<div className="top-5-contributors">
					Top 5 Contributors
					<ComingSoon />
				</div>
			),
			disabled: true,
			testId: 'timeline-tab-top-contributors',
		},
	];

	return <Tabs2 tabs={tabs} initialSelectedTab={TimelineTab.OVERALL_STATUS} />;
}

function TimelineFilters(): JSX.Element {
	const { search } = useAppLocation();
	const searchParams = useMemo(() => new URLSearchParams(search), [search]);

	const initialSelectedTab = useMemo(
		() => searchParams.get('timelineFilter') ?? TimelineFilter.ALL,
		[searchParams],
	);

	const handleFilter = (value: TimelineFilter): void => {
		const params = getUnstableCurrentSearchParams();
		params.set('timelineFilter', value);
		navigate({ search: params.toString() });
	};

	const tabs = [
		{
			value: TimelineFilter.ALL,
			label: 'All',
			testId: 'timeline-filter-all',
		},
		{
			value: TimelineFilter.FIRED,
			label: 'Fired',
			testId: 'timeline-filter-fired',
		},
		{
			value: TimelineFilter.RESOLVED,
			label: 'Resolved',
			testId: 'timeline-filter-resolved',
		},
	];

	return (
		<Tabs2
			tabs={tabs}
			initialSelectedTab={initialSelectedTab}
			onSelectTab={handleFilter}
			hasResetButton
		/>
	);
}

function TabsAndFilters(): JSX.Element {
	return (
		<div className="timeline-tabs-and-filters">
			<TimelineTabs />
			<TimelineFilters />
		</div>
	);
}

export default TabsAndFilters;
