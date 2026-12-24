import { UsageRow } from './types';

export const getRowKey = (row: UsageRow): string => row.key;

export const getRowTestId = (row: UsageRow): string =>
	`billing-usage-row-${row.key}`;
