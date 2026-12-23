import { ReactNode, useEffect, useMemo, useState } from 'react';
// eslint-disable-next-line no-restricted-imports
import { useSelector } from 'react-redux';
import { Histogram, Info, RefreshCw } from '@signozhq/icons';
import { KnownContextTargetKindDTO } from '@signozhq/noz-client';
import { AppLink } from 'lib/router/AppLink';
import { useAppParams } from 'lib/router/useAppParams';
import { Callout } from '@signozhq/ui/callout';
import { Typography } from '@signozhq/ui/typography';
import { ResizeTable, type ResizeTableColumn } from 'components/ResizeTable';
import ROUTES from 'constants/routes';
import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';
import useErrorNotification from 'hooks/useErrorNotification';
import { useQueryService } from 'hooks/useQueryService';
import useResourceAttribute from 'hooks/useResourceAttribute';
import { convertRawQueriesToTraceSelectedTags } from 'hooks/useResourceAttribute/utils';
import { AppState } from 'store/reducers';
import { GlobalReducer } from 'types/reducer/globalTime';
import { Tags } from 'hooks/useResourceAttribute/types';

import './ServiceTopLevelOperations.styles.scss';

export default function ServiceTopLevelOperations(): JSX.Element {
	const { servicename: encodedServiceName } = useAppParams<'servicename'>();

	useAssistantContext({
		root: {
			kind: KnownContextTargetKindDTO.service,
			resourceId: encodedServiceName,
		},
	});

	const { maxTime, minTime, selectedTime } = useSelector<
		AppState,
		GlobalReducer
	>((state) => state.globalTime);
	const servicename = decodeURIComponent(encodedServiceName || '');
	const { queries } = useResourceAttribute();
	const selectedTags = useMemo(
		() => (convertRawQueriesToTraceSelectedTags(queries) as Tags[]) || [],
		[queries],
	);

	const [topLevelOperations, setTopLevelOperations] = useState<string[]>([]);

	const { data, error, isLoading } = useQueryService({
		minTime,
		maxTime,
		selectedTime,
		selectedTags,
	});

	useErrorNotification(error);

	useEffect(() => {
		const selectedService = data?.find(
			(service) => service.serviceName === servicename,
		);

		setTopLevelOperations(selectedService?.dataWarning?.topLevelOps || []);
	}, [servicename, data]);

	const alertDesc = (): ReactNode => (
		<div className="">
			SigNoz calculates the RED metrics for a service using the entry-point spans.
			For more details, you can check out our
			<a
				href="https://signoz.io/docs/userguide/metrics/"
				target="_blank"
				rel="noreferrer"
			>
				{' '}
				docs
			</a>
			. We expect the number of unique entry-point operations to be no more than
			2500. The high number of top level operations might be due to an
			instrumentation issue in your service. Below table shows the sample top level
			operations. Please refer to official docs for span name guidelines{' '}
			<a
				href="https://opentelemetry.io/docs/specs/otel/trace/api/#span"
				target="_blank"
				rel="noreferrer"
			>
				{' '}
				here
			</a>{' '}
			and update the instrumentation to to follow the guidelines. If there are any
			dynamic IDs in the span name, make sure to use the span attributes instead.
			If you have more questions, please reach out to us via support.
		</div>
	);

	const columns: ResizeTableColumn<{ operation: string }>[] = [
		{
			title: 'Top Level Operation',
			key: 'top-level-operation',
			dataIndex: 'operation',
			render: (operation: string): JSX.Element => (
				<div className="top-level-operations-list-item" key={operation}>
					<Typography
						variant="paragraph"
						size="base"
						weight="regular"
						color="inherit"
						as="span"
						textOverflow="wrap"
					>
						{' '}
						{operation}{' '}
					</Typography>
				</div>
			),
		},
	];

	return (
		<div className="container">
			<Typography
				variant="paragraph"
				size="medium"
				weight="bold"
				color="inherit"
				as="h5"
				display="flex"
				gap={4}
				marginY={4}
				textOverflow="wrap"
			>
				<AppLink to={ROUTES.APPLICATION}>
					<span className="breadcrumb">
						{' '}
						<Histogram size={12} /> services{' '}
					</span>
				</AppLink>
				<div className="divider">/</div>
				<AppLink to={`${ROUTES.APPLICATION}/${servicename}`}>
					<span className="breadcrumb">{servicename} </span>
				</AppLink>
			</Typography>

			<div className="info-alert">
				<Callout color="info" size="sm" icon={<Info />}>
					{alertDesc()}
				</Callout>
			</div>

			{isLoading && (
				<div className="loading-top-level-operations">
					<Typography
						variant="paragraph"
						size="medium"
						weight="bold"
						color="inherit"
						as="h5"
						marginY={4}
						textOverflow="wrap"
					>
						<RefreshCw className="animate-spin" size="sm" /> Loading ...
					</Typography>
				</div>
			)}

			{!isLoading && (
				<div
					className="top-level-operations-list"
					data-testid="top-level-operations-table"
				>
					<ResizeTable
						columns={columns}
						title={(): string => 'Top Level Operations'}
						dataSource={topLevelOperations.map((operation) => ({ operation }))}
						rowKey="operation"
						loading={isLoading}
						showHeader={false}
						pagination={{
							pageSize: 100,
							showTotal: (total: number, range: number[]): string =>
								`${range[0]}-${range[1]} of ${total}`,
						}}
					/>
				</div>
			)}
		</div>
	);
}
