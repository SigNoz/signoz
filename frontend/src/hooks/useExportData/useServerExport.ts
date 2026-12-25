import { useCallback, useState } from 'react';
import { useAppSelectedTime } from 'store/globalTime/appTimeHooks';
import { toast } from '@signozhq/ui/toast';
import { downloadExportData } from 'api/v1/download/downloadExportData';
import { prepareQueryRangePayloadV5, TelemetryFieldKey } from 'api/v5/v5';
import { PANEL_TYPES } from 'constants/queryBuilder';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { DataSource } from 'types/common/queryBuilder';

interface ExportOptions {
	format: string;
	rowLimit: number;
	clearSelectColumns: boolean;
	selectedColumns?: TelemetryFieldKey[];
}

interface UseExportRawDataProps {
	dataSource: DataSource;
	panelType?: PANEL_TYPES;
}

interface UseExportRawDataReturn {
	isDownloading: boolean;
	handleExportRawData: (options: ExportOptions) => Promise<void>;
}

export function useExportRawData({
	dataSource,
	panelType = PANEL_TYPES.LIST,
}: UseExportRawDataProps): UseExportRawDataReturn {
	const [isDownloading, setIsDownloading] = useState<boolean>(false);

	const { stagedQuery } = useQueryBuilder();

	const globalSelectedInterval = useAppSelectedTime();

	const handleExportRawData = useCallback(
		async ({
			format,
			rowLimit,
			clearSelectColumns,
			selectedColumns,
		}: ExportOptions): Promise<void> => {
			if (!stagedQuery) {
				return;
			}

			try {
				setIsDownloading(true);

				const selectColumnsOverride = clearSelectColumns
					? {}
					: selectedColumns?.length
						? { selectColumns: selectedColumns }
						: {};

				const exportQuery = {
					...stagedQuery,
					builder: {
						...stagedQuery.builder,
						queryData: stagedQuery.builder.queryData.map((qd) => ({
							...qd,
							groupBy: [],
							having: { expression: '' },
							limit: rowLimit,
							...selectColumnsOverride,
						})),
						queryTraceOperator: (stagedQuery.builder.queryTraceOperator || []).map(
							(traceOp) => ({
								...traceOp,
								groupBy: [],
								having: { expression: '' },
								limit: rowLimit,
								...selectColumnsOverride,
							}),
						),
					},
				};

				const { queryPayload } = prepareQueryRangePayloadV5({
					query: exportQuery,
					graphType: panelType,
					selectedTime: 'GLOBAL_TIME',
					globalSelectedInterval,
				});

				await downloadExportData({ format, body: queryPayload });
				toast.success('Export completed successfully');
			} catch (error) {
				toast.danger(`Failed to export ${dataSource}. Please try again.`, {
					action: { label: 'Dismiss' },
				});
			} finally {
				setIsDownloading(false);
			}
		},
		[stagedQuery, globalSelectedInterval, dataSource, panelType],
	);

	return { isDownloading, handleExportRawData };
}
