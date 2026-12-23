import { useMemo } from 'react';
import { Drawer } from '@signozhq/ui/drawer';
import { Divider } from '@signozhq/ui/divider';
import { Typography } from '@signozhq/ui/typography';
import { RowData } from 'components/CeleryOverview/CeleryOverviewTable/CeleryOverviewTable';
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
		<Drawer
			testId="mq-overview-details-drawer"
			type="inspector"
			stack="overlay"
			width="extra-wide"
			title={String(details.service_name)}
			onClose={onClose}
			open={!!details}
		>
			<div className="celery-overview-detail-container">
				<div>
					<Typography
						variant="paragraph"
						size="small"
						weight="regular"
						color="secondary"
						as="span"
						textOverflow="wrap"
					>
						{details.span_name}
					</Typography>
					<Divider orientation="vertical" />
					<Typography
						variant="paragraph"
						size="small"
						weight="regular"
						color="secondary"
						as="span"
						textOverflow="wrap"
					>
						{details.messaging_system}
					</Typography>
					<Divider orientation="vertical" />
					<Typography
						variant="paragraph"
						size="small"
						weight="regular"
						color="secondary"
						as="span"
						textOverflow="wrap"
					>
						{details.destination}
					</Typography>
					<Divider orientation="vertical" />
					<Typography
						variant="paragraph"
						size="small"
						weight="regular"
						color="secondary"
						as="span"
						textOverflow="wrap"
					>
						{details.kind_string}
					</Typography>
				</div>
				<ValueInfo filters={filters} />
				<OverviewRightPanelGraph filters={filters} />
			</div>
		</Drawer>
	);
}
