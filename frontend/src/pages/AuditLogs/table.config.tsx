import { ReactElement } from 'react';
import { TableColumnDef } from 'components/TanStackTableView';
import { getBodyDisplay } from 'lib/logs/logBody';

import { EmailCell } from './components/QueryResultCells/EmailCell';
import { OutcomeCell } from './components/QueryResultCells/OutcomeCell';
import { TextCell } from './components/QueryResultCells/TextCell';
import { TimeCell } from './components/QueryResultCells/TimeCell';
import { COLUMN_MIN_WIDTH, COLUMN_STATIC_OPTIONS } from './constants';
import { AuditLog } from './types';
import {
	EMPTY_VALUE,
	getOutcome,
	getPrincipalEmail,
	isServiceAccount,
} from './utils';

// Fields with their own cell and width; the id and header come from the field like any other column.
export const KNOWN_AUDIT_COLUMNS: Record<
	string,
	Omit<TableColumnDef<AuditLog>, 'id' | 'header'>
> = {
	timestamp: {
		...COLUMN_STATIC_OPTIONS,
		width: { default: 170, min: 170 },
		accessorFn: (log): string => log.date,
		cell: ({ row }): ReactElement => <TimeCell date={row.date} />,
	},
	'signoz.principal.email': {
		...COLUMN_STATIC_OPTIONS,
		width: { default: 260, max: 320, min: 220 },
		accessorFn: getPrincipalEmail,
		cell: ({ row }): ReactElement => (
			<EmailCell email={getPrincipalEmail(row)} isBot={isServiceAccount(row)} />
		),
	},
	'signoz.audit.outcome': {
		...COLUMN_STATIC_OPTIONS,
		enableResize: false,
		width: { fixed: 180 },
		accessorFn: getOutcome,
		cell: ({ row }): ReactElement => <OutcomeCell outcome={getOutcome(row)} />,
	},
	body: {
		...COLUMN_STATIC_OPTIONS,
		width: { min: COLUMN_MIN_WIDTH },
		accessorFn: (log): string => getBodyDisplay(log.body) || EMPTY_VALUE,
		cell: ({ value }): ReactElement => <TextCell value={value as string} />,
	},
};
