import { ErrorResponseHandlerV2 } from 'api/ErrorResponseHandlerV2';
import { queryVariableValues } from 'api/generated/services/querier';
import { AxiosError } from 'axios';
import getStartEndRangeTime from 'lib/getStartEndRangeTime';
import store from 'store';
import { ErrorV2Resp } from 'types/api';
import { Props } from 'types/api/dashboard/variables/query';

const dashboardVariablesQuery = async (
	props: Props,
	signal?: AbortSignal,
): Promise<(string | number)[]> => {
	try {
		const { globalTime } = store.getState();
		const { start, end } = getStartEndRangeTime({
			type: 'GLOBAL_TIME',
			interval: globalTime.selectedTime,
		});

		const timeVariables: Record<string, number> = {
			start_timestamp_ms: parseInt(start, 10) * 1e3,
			end_timestamp_ms: parseInt(end, 10) * 1e3,
			start_timestamp_nano: parseInt(start, 10) * 1e9,
			end_timestamp_nano: parseInt(end, 10) * 1e9,
			start_timestamp: parseInt(start, 10),
			end_timestamp: parseInt(end, 10),
		};

		const response = await queryVariableValues(
			{ ...props, variables: { ...props.variables, ...timeVariables } },
			signal,
		);

		return response.data.variableValues as (string | number)[];
	} catch (error) {
		return ErrorResponseHandlerV2(error as AxiosError<ErrorV2Resp>);
	}
};

export default dashboardVariablesQuery;
