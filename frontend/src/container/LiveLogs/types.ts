import type { OptionFormatTypes } from 'constants/optionsFormatTypes';
import { QueryData, QueryDataV3 } from 'types/api/widgets/getQuery';

export type QueryHistoryState = {
	graphQueryPayload: QueryData[];
	listQueryPayload: QueryDataV3[];
};

export interface LogsFormatItem {
	key: OptionFormatTypes;
	label: string;
	data?: { title: string };
}
