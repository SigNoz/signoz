import { useMemo, useState } from 'react';
import { useAppTimeRange } from 'store/globalTime/appTimeHooks';
import { useQuery } from '@tanstack/react-query';
import { useAppParams } from 'lib/router/useAppParams';
import getTopOperations from 'api/metrics/getTopOperations';
import TopOperationsTable from 'container/MetricsApplication/TopOperationsTable';
import useResourceAttribute from 'hooks/useResourceAttribute';
import { convertRawQueriesToTraceSelectedTags } from 'hooks/useResourceAttribute/utils';
import { PayloadProps } from 'types/api/metrics/getTopOperations';
import { Tags } from 'hooks/useResourceAttribute/types';

function TopOperation(): JSX.Element {
	const { maxTime, minTime } = useAppTimeRange();
	const { servicename: encodedServiceName } = useAppParams<{
		servicename?: string;
	}>();
	const servicename = decodeURIComponent(encodedServiceName || '');

	const [isEntryPoint, setIsEntryPoint] = useState<boolean>(false);

	const { queries } = useResourceAttribute();
	const selectedTags = useMemo(
		() => (convertRawQueriesToTraceSelectedTags(queries) as Tags[]) || [],
		[queries],
	);

	const { data, isLoading } = useQuery<PayloadProps>({
		queryKey: [minTime, maxTime, servicename, selectedTags, isEntryPoint],
		queryFn: (): Promise<PayloadProps> =>
			getTopOperations({
				service: servicename || '',
				start: minTime,
				end: maxTime,
				selectedTags,
				isEntryPoint,
			}),
	});

	const topOperationData = data || [];

	return (
		<TopOperationsTable
			data={topOperationData}
			isLoading={isLoading}
			isEntryPoint={isEntryPoint}
			onEntryPointToggle={setIsEntryPoint}
		/>
	);
}

export default TopOperation;
