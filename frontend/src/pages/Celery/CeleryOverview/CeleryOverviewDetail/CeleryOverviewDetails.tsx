import { useMemo } from 'react';
import { Drawer } from '@signozhq/ui/drawer';
import { RowData } from 'components/CeleryOverview/CeleryOverviewTable/CeleryOverviewTable';
import CeleryDrawerFacts from 'components/CeleryTask/CeleryDrawerFacts/CeleryDrawerFacts';
import CloseOnOutsidePress from 'components/DetailsPanel/CloseOnOutsidePress/CloseOnOutsidePress';
import { TagFilterItem } from 'types/api/queryBuilder/queryBuilderData';

import { getFiltersFromKeyValue } from '../CeleryOverviewUtils';
import OverviewRightPanelGraph from './OverviewRightPanelGraph';
import ValueInfo from './ValueInfo';

import 'components/CeleryTask/CeleryTaskDetail/CeleryTaskDetail.style.scss';
import './CeleryOverviewDetails.styles.scss';

export default function CeleryOverviewDetails({
	details,
	onClose,
}: {
	details: RowData;
	onClose: () => void;
}): JSX.Element {
	const filters: TagFilterItem[] = useMemo(() => {
		const keyValues = Object.entries(details).map(([key, value]) => {
			switch (key) {
				case 'service_name':
					return getFiltersFromKeyValue('service.name', value, 'resource');
				case 'span_name':
					return getFiltersFromKeyValue('name', value, '');
				case 'messaging_system':
					return value === 'celery'
						? undefined
						: getFiltersFromKeyValue('messaging.system', value, 'tag');
				case 'destination':
					return getFiltersFromKeyValue(
						details.messaging_system === 'celery'
							? 'messaging.destination'
							: 'messaging.destination.name',
						value,
						'tag',
					);
				case 'kind_string':
					return getFiltersFromKeyValue('kind_string', value, '');
				default:
					return undefined;
			}
		});

		return keyValues.filter((item) => item !== undefined) as TagFilterItem[];
	}, [details]);

	return (
		<CloseOnOutsidePress isOpen={!!details} onClose={onClose}>
			<Drawer
				type="inspector"
				stack="overlay"
				width="entity"
				title={String(details.service_name)}
				open={!!details}
				onClose={onClose}
				testId="mq-overview-details-drawer"
			>
				<CeleryDrawerFacts
					facts={[
						{ key: 'span_name', value: details.span_name },
						{ key: 'messaging_system', value: details.messaging_system },
						{ key: 'destination', value: details.destination },
						{ key: 'kind_string', value: details.kind_string },
					]}
				/>
				<div className="celery-task-detail-drawer celery-overview-detail-container">
					<ValueInfo filters={filters} />
					<OverviewRightPanelGraph filters={filters} />
				</div>
			</Drawer>
		</CloseOnOutsidePress>
	);
}
