import { ReactElement, useMemo } from 'react';
import LogStateIndicator from 'components/Logs/LogStateIndicator/LogStateIndicator';
import { TableColumnDef } from 'components/TanStackTableView';
import { useAuditLogsOptionsStore } from '../store/useAuditLogsOptionsStore';

import { COLUMN_STATIC_OPTIONS } from '../constants';
import { AuditLog, AuditLogsColumnIds } from '../types';
import {
	getBody,
	getEventName,
	getOutcome,
	getPrincipalEmail,
	getResourceId,
	getResourceName,
	isServiceAccount,
	truncateId,
} from '../utils';
import { EmailCell } from '../components/QueryResultCells/EmailCell';
import { MonospaceCell } from '../components/QueryResultCells/MonospaceCell';
import { OutcomeCell } from '../components/QueryResultCells/OutcomeCell';
import { TextCell } from '../components/QueryResultCells/TextCell';
import { TimeCell } from '../components/QueryResultCells/TimeCell';

export const useAuditLogColumns = (): TableColumnDef<AuditLog>[] => {
	const fontSize = useAuditLogsOptionsStore((state) => state.fontSize);

	return useMemo(() => {
		const outcomeIndicator: TableColumnDef<AuditLog> = {
			id: AuditLogsColumnIds.OUTCOME_INDICATOR,
			header: '',
			pin: 'left',
			...COLUMN_STATIC_OPTIONS,
			width: { fixed: 32 },
			cell: ({ row }): ReactElement => (
				<LogStateIndicator
					fontSize={fontSize}
					severityText={row.severity_text}
					severityNumber={row.severity_number}
				/>
			),
		};

		const time: TableColumnDef<AuditLog> = {
			id: AuditLogsColumnIds.TIME,
			header: 'Time',
			...COLUMN_STATIC_OPTIONS,
			width: { default: 170, min: 170 },
			accessorFn: (log): string => log.date,
			cell: ({ row }): ReactElement => <TimeCell date={row.date} />,
		};

		const fields: TableColumnDef<AuditLog>[] = [
			{
				id: AuditLogsColumnIds.PRINCIPAL_EMAIL,
				header: 'Principal email',
				...COLUMN_STATIC_OPTIONS,
				width: { default: 260, max: 320, min: 220 },
				accessorFn: getPrincipalEmail,
				cell: ({ row }): ReactElement => (
					<EmailCell email={getPrincipalEmail(row)} isBot={isServiceAccount(row)} />
				),
			},
			{
				id: AuditLogsColumnIds.EVENT_NAME,
				header: 'Event name',
				...COLUMN_STATIC_OPTIONS,
				width: { default: 200, max: 240, min: 180 },
				accessorFn: getEventName,
				cell: ({ row }): ReactElement => (
					<MonospaceCell value={getEventName(row)} />
				),
			},
			{
				id: AuditLogsColumnIds.RESOURCE_NAME,
				header: 'Resource name',
				...COLUMN_STATIC_OPTIONS,
				width: { default: 170, max: 220, min: 140 },
				accessorFn: getResourceName,
				cell: ({ row }): ReactElement => (
					<MonospaceCell value={getResourceName(row)} />
				),
			},
			{
				id: AuditLogsColumnIds.RESOURCE_ID,
				header: 'Resource ID',
				...COLUMN_STATIC_OPTIONS,
				width: { default: 140, max: 160, min: 120 },
				accessorFn: getResourceId,
				cell: ({ row }): ReactElement => (
					<TextCell
						value={getResourceId(row)}
						displayValue={truncateId(getResourceId(row))}
						monospace
					/>
				),
			},
			{
				id: AuditLogsColumnIds.OUTCOME,
				header: 'Outcome',
				...COLUMN_STATIC_OPTIONS,
				width: { fixed: 120 },
				accessorFn: getOutcome,
				cell: ({ row }): ReactElement => <OutcomeCell outcome={getOutcome(row)} />,
			},
			{
				id: AuditLogsColumnIds.BODY,
				header: 'Body',
				...COLUMN_STATIC_OPTIONS,
				width: { default: 1000, min: 300, max: 1000, ignoreLastColumnFill: true },
				accessorFn: getBody,
				cell: ({ row }): ReactElement => (
					<TextCell value={getBody(row)} testId="audit-logs-body-cell" />
				),
			},
		];

		return [outcomeIndicator, time, ...fields];
	}, [fontSize]);
};
