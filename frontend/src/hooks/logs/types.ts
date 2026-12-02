import { MouseEvent } from 'react';
import { ScalarFieldValue } from 'utils/stringUtils';
import { ILog } from 'types/api/logs/log';
import { DataTypes } from 'types/api/queryBuilder/queryAutocompleteResponse';

export type LogTimeRange = {
	start: number;
	end: number;
};

export type UseCopyLogLink = {
	isHighlighted: boolean;
	isLogsExplorerPage: boolean;
	activeLogId: string | null;
	onLogCopy: (event?: MouseEvent<HTMLElement>) => void;
	onClearActiveLog: () => void;
};

export type LogWithId = { id: string };

export type UseActiveLog<T extends LogWithId = ILog> = {
	activeLog: T | null;
	onSetActiveLog: (log: T) => void;
	onClearActiveLog: () => void;
	onAddToQuery: (
		fieldKey: string,
		fieldValue: ScalarFieldValue,
		operator: string,
		dataType?: DataTypes,
	) => void;
};
