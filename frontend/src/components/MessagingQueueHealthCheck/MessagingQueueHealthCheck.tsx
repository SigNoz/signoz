import { useEffect, useMemo, useState } from 'react';
import { Button } from 'antd';
import { convertToApiError } from 'api/ErrorResponseHandlerForGeneratedAPIs';
import cx from 'classnames';
import { useOnboardingStatus } from 'hooks/messagingQueue/useOnboardingStatus';
import { Bolt, FolderTree } from '@signozhq/icons';
import { MessagingQueueHealthCheckService } from 'pages/MessagingQueues/MessagingQueuesUtils';

import AttributeCheckList from './AttributeCheckList';

import './MessagingQueueHealthCheck.styles.scss';

interface MessagingQueueHealthCheckProps {
	serviceToInclude: string[];
}

function MessagingQueueHealthCheck({
	serviceToInclude,
}: MessagingQueueHealthCheckProps): JSX.Element {
	const [loading, setLoading] = useState(false);
	const [checkListOpen, setCheckListOpen] = useState(false);

	const isIncluded = (service: MessagingQueueHealthCheckService): boolean =>
		serviceToInclude.includes(service);

	// Consumer Data
	const {
		data: consumerData,
		error: consumerError,
		isFetching: consumerLoading,
	} = useOnboardingStatus(
		MessagingQueueHealthCheckService.Consumers,
		isIncluded(MessagingQueueHealthCheckService.Consumers),
	);

	// Producer Data
	const {
		data: producerData,
		error: producerError,
		isFetching: producerLoading,
	} = useOnboardingStatus(
		MessagingQueueHealthCheckService.Producers,
		isIncluded(MessagingQueueHealthCheckService.Producers),
	);

	// Kafka Data
	const {
		data: kafkaData,
		error: kafkaError,
		isFetching: kafkaLoading,
	} = useOnboardingStatus(
		MessagingQueueHealthCheckService.Kafka,
		isIncluded(MessagingQueueHealthCheckService.Kafka),
	);

	// combined loading and update state
	useEffect(() => {
		setLoading(consumerLoading || producerLoading || kafkaLoading);
	}, [consumerLoading, producerLoading, kafkaLoading]);

	const missingConfiguration = useMemo(
		() =>
			[
				{ service: MessagingQueueHealthCheckService.Consumers, data: consumerData },
				{ service: MessagingQueueHealthCheckService.Producers, data: producerData },
				{ service: MessagingQueueHealthCheckService.Kafka, data: kafkaData },
			]
				.filter(({ service }) => serviceToInclude.includes(service))
				.reduce(
					(total, { data }) =>
						total + (data?.filter((check) => !check.passed).length ?? 0),
					0,
				),
		[consumerData, producerData, kafkaData, serviceToInclude],
	);

	return (
		<div>
			<Button
				onClick={(): void => setCheckListOpen(true)}
				loading={loading}
				className={cx(
					'config-btn',
					missingConfiguration ? 'missing-config-btn' : '',
				)}
				icon={<Bolt size={12} />}
			>
				<div className="config-btn-content">
					{missingConfiguration
						? `Missing Configuration (${missingConfiguration})`
						: 'Configuration'}
				</div>
				<FolderTree size={14} />
			</Button>
			<AttributeCheckList
				visible={checkListOpen}
				onClose={(): void => setCheckListOpen(false)}
				onboardingStatusResponses={[
					{
						title: 'Consumers',
						data: consumerData || [],
						errorMsg: convertToApiError(consumerError)?.getErrorMessage(),
					},
					{
						title: 'Producers',
						data: producerData || [],
						errorMsg: convertToApiError(producerError)?.getErrorMessage(),
					},
					{
						title: 'Kafka',
						data: kafkaData || [],
						errorMsg: convertToApiError(kafkaError)?.getErrorMessage(),
					},
				].filter((item) => serviceToInclude.includes(item.title.toLowerCase()))}
				loading={loading}
			/>
		</div>
	);
}

export default MessagingQueueHealthCheck;
