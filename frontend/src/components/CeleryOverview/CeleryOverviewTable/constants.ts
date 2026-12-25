import type { SortState } from 'components/TanStackTableView/types';

export const COLUMN_STORAGE_KEY = 'celery-overview';

export const PAGE_SIZE = 20;

export const DEFAULT_ORDER_BY: SortState = {
	columnName: 'error_percentage',
	order: 'desc',
};

export const NUMERIC_COLUMN_IDS = new Set([
	'error_percentage',
	'p95_latency',
	'throughput',
]);
