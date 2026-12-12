import { ReactElement, useMemo } from 'react';
import LogStateIndicator from 'components/Logs/LogStateIndicator/LogStateIndicator';
import { TableColumnDef } from 'components/TanStackTableView';
import { AUDIT_LOGS_REQUIRED_COLUMNS } from 'container/OptionsMenu/constants';
import { buildCompositeKey } from 'container/OptionsMenu/utils';
import { useIsBodyJsonEnabled } from 'hooks/logs/useIsBodyJsonEnabled';
import { coerceToString } from 'utils/stringUtils';

import { TextCell } from '../components/QueryResultCells/TextCell';
import { COLUMN_MIN_WIDTH, COLUMN_STATIC_OPTIONS } from '../constants';
import { AuditLog, AuditLogsColumnIds, UseAuditLogColumnsArgs } from '../types';
import { getAuditFieldDisplay, getColumnHeader } from '../utils';
import { KNOWN_AUDIT_COLUMNS } from '../table.config';

export const useAuditLogColumns = ({
	fontSize,
	selectedColumns,
}: UseAuditLogColumnsArgs): TableColumnDef<AuditLog>[] => {
	const isBodyJsonEnabled = useIsBodyJsonEnabled();

	return useMemo(() => {
		const outcomeIndicator: TableColumnDef<AuditLog> = {
			id: AuditLogsColumnIds.OUTCOME_INDICATOR,
			header: '',
			pin: 'left',
			...COLUMN_STATIC_OPTIONS,
			enableResize: false,
			width: { fixed: 32 },
			cell: ({ row }): ReactElement => (
				<LogStateIndicator
					fontSize={fontSize}
					severityText={row.severity_text}
					severityNumber={row.severity_number}
				/>
			),
		};

		const fields = selectedColumns.map((field): TableColumnDef<AuditLog> => {
			const id = buildCompositeKey(
				field.name,
				field.fieldContext,
				field.fieldDataType,
			);
			const header = getColumnHeader(field.name);
			const known = KNOWN_AUDIT_COLUMNS[field.name];
			const enableRemove = !AUDIT_LOGS_REQUIRED_COLUMNS.includes(
				buildCompositeKey(field.name, field.fieldContext),
			);
			if (known) {
				return { ...known, id, header, enableRemove };
			}
			return {
				id,
				header,
				...COLUMN_STATIC_OPTIONS,
				enableRemove,
				width: { min: COLUMN_MIN_WIDTH },
				accessorFn: (log): string =>
					getAuditFieldDisplay(log, field.name, isBodyJsonEnabled),
				cell: ({ value }): ReactElement => (
					<TextCell value={coerceToString(value)} />
				),
			};
		});

		return [outcomeIndicator, ...fields];
	}, [fontSize, selectedColumns, isBodyJsonEnabled]);
};
