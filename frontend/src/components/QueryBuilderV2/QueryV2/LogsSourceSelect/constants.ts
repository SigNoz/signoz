import { SelectItemType } from '@signozhq/ui/select';

export const LOGS_SOURCE = 'logs';
export const AUDIT_SOURCE = 'audit';

export const LOGS_SOURCE_OPTIONS: SelectItemType[] = [
	{ type: 'item', value: LOGS_SOURCE, label: 'Logs' },
	{ type: 'item', value: AUDIT_SOURCE, label: 'Audit' },
];
