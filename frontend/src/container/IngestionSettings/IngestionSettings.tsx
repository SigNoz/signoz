import { useQuery } from '@tanstack/react-query';
import { Skeleton } from '@signozhq/ui/skeleton';
import { Typography } from '@signozhq/ui/typography';
import getIngestionData from 'api/settings/getIngestionData';
import CopyButton from 'periscope/components/CopyButton/CopyButton';
import { useAppContext } from 'providers/App/App';
import { IngestionDataType } from 'types/api/settings/ingestion';

import styles from './IngestionSettings.module.scss';
import './IngestionSettings.styles.scss';

export default function IngestionSettings(): JSX.Element {
	const { user } = useAppContext();

	const { data: ingestionData, isFetching } = useQuery({
		queryFn: getIngestionData,
		queryKey: ['getIngestionData', user?.id],
	});

	const injectionDataPayload =
		ingestionData &&
		ingestionData.payload &&
		Array.isArray(ingestionData.payload) &&
		ingestionData?.payload[0];

	const data: IngestionDataType[] = [
		{
			key: '1',
			name: 'Ingestion URL',
			value: injectionDataPayload?.ingestionURL,
		},
		{
			key: '2',
			name: 'Ingestion Key',
			value: injectionDataPayload?.ingestionKey,
		},
		{
			key: '3',
			name: 'Ingestion Region',
			value: injectionDataPayload?.dataRegion,
		},
	];

	return (
		<div className="ingestion-settings-container">
			<Typography
				variant="paragraph"
				size="base"
				weight="regular"
				color="inherit"
				as="span"
				textOverflow="wrap"
			>
				You can use the following ingestion credentials to start sending your
				telemetry data to SigNoz
			</Typography>

			<table className={styles.credentials}>
				<thead>
					<tr>
						<th scope="col">Name</th>
						<th scope="col" aria-label="Value" />
					</tr>
				</thead>
				<tbody>
					{data.map(({ key, name, value }) => (
						<tr key={key}>
							<th scope="row">{name}</th>
							<td>
								{isFetching ? (
									<Skeleton.Input size="sm" active />
								) : (
									<div className={styles.value}>
										{value}
										{value && (
											<CopyButton
												value={value}
												size={12}
												ariaLabel={`Copy ${name}`}
												testId={`ingestion-settings-copy-${key}`}
											/>
										)}
									</div>
								)}
							</td>
						</tr>
					))}
				</tbody>
			</table>
		</div>
	);
}
