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
export function getKnownAuditColumns(
	isBodyJsonEnabled: boolean,
): Record<string, Omit<TableColumnDef<AuditLog>, 'id' | 'header'>> {
	return {
		timestamp: {
			...COLUMN_STATIC_OPTIONS,
			width: { default: 170, min: 170 },
			accessorFn: (log): string => log.date,
			cell: ({ row }): ReactElement => <TimeCell date={row.date} />,
		},
		'signoz.principal.email': {
			...COLUMN_STATIC_OPTIONS,
			width: { default: 260, max: 320, min: 220 },
			accessorFn: (log): string => getPrincipalEmail(log, isBodyJsonEnabled),
			cell: ({ row }): ReactElement => (
				<EmailCell
					email={getPrincipalEmail(row, isBodyJsonEnabled)}
					isBot={isServiceAccount(row, isBodyJsonEnabled)}
				/>
			),
		},
		'signoz.audit.outcome': {
			...COLUMN_STATIC_OPTIONS,
			enableResize: false,
			width: { fixed: 180 },
			accessorFn: (log): string => getOutcome(log, isBodyJsonEnabled),
			cell: ({ row }): ReactElement => (
				<OutcomeCell outcome={getOutcome(row, isBodyJsonEnabled)} />
			),
		},
		body: {
			...COLUMN_STATIC_OPTIONS,
			width: { min: COLUMN_MIN_WIDTH },
			accessorFn: (log): string => getBodyDisplay(log.body) || EMPTY_VALUE,
			cell: ({ value }): ReactElement => <TextCell value={value as string} />,
		},
	};
}
