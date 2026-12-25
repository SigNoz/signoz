import { useCallback, useMemo, useState } from 'react';
import { Button } from '@signozhq/ui/button';
import { Popover, usePopoverHandle } from '@signozhq/ui/popover';
import { RadioGroup } from '@signozhq/ui/radio-group';
import { Tooltip } from '@signozhq/ui/tooltip';
import { Typography } from '@signozhq/ui/typography';
import { TelemetryFieldKey } from 'api/v5/v5';
import { PANEL_TYPES } from 'constants/queryBuilder';
import { useExportRawData } from 'hooks/useExportData/useServerExport';
import { Download } from '@signozhq/icons';
import { DataSource } from 'types/common/queryBuilder';

import {
	DownloadColumnsScopes,
	DownloadFormats,
	DownloadRowCounts,
} from './constants';

import './DownloadOptionsMenu.styles.scss';

interface DownloadOptionsMenuProps {
	dataSource: DataSource;
	selectedColumns?: TelemetryFieldKey[];
	panelType?: PANEL_TYPES;
}

export default function DownloadOptionsMenu({
	dataSource,
	selectedColumns,
	panelType,
}: DownloadOptionsMenuProps): JSX.Element {
	const [exportFormat, setExportFormat] = useState<string>(DownloadFormats.CSV);
	const [rowLimit, setRowLimit] = useState<number>(DownloadRowCounts.TEN_K);
	const [columnsScope, setColumnsScope] = useState<string>(
		DownloadColumnsScopes.ALL,
	);
	const [isPopoverOpen, setIsPopoverOpen] = useState<boolean>(false);
	const popover = usePopoverHandle();

	const { isDownloading, handleExportRawData } = useExportRawData({
		dataSource,
		panelType,
	});

	const handleExport = useCallback(async (): Promise<void> => {
		popover.close();
		await handleExportRawData({
			format: exportFormat,
			rowLimit,
			clearSelectColumns:
				dataSource !== DataSource.TRACES &&
				columnsScope === DownloadColumnsScopes.ALL,
			selectedColumns,
		});
	}, [
		exportFormat,
		rowLimit,
		columnsScope,
		selectedColumns,
		handleExportRawData,
		dataSource,
		popover,
	]);

	const popoverContent = useMemo(
		() => (
			<div className="export-options-container">
				<div className="export-format">
					<Typography
						variant="uppercase"
						size="small"
						weight="medium"
						color="main"
						as="p"
						marginBottom={4}
						textOverflow="wrap"
					>
						FORMAT
					</Typography>
					<RadioGroup
						color="primary"
						value={exportFormat}
						onChange={setExportFormat}
						items={[
							{ value: DownloadFormats.CSV, label: 'csv' },
							{ value: DownloadFormats.JSONL, label: 'jsonl' },
						]}
					/>
				</div>

				<div className="horizontal-line" />

				<div className="row-limit">
					<Typography
						variant="uppercase"
						size="small"
						weight="medium"
						color="main"
						as="p"
						marginBottom={4}
						textOverflow="wrap"
					>
						Number of Rows
					</Typography>
					<RadioGroup
						color="primary"
						value={String(rowLimit)}
						onChange={(value): void => setRowLimit(Number(value))}
						items={[
							{ value: String(DownloadRowCounts.TEN_K), label: '10k' },
							{ value: String(DownloadRowCounts.THIRTY_K), label: '30k' },
							{ value: String(DownloadRowCounts.FIFTY_K), label: '50k' },
						]}
					/>
				</div>

				{dataSource !== DataSource.TRACES && (
					<>
						<div className="horizontal-line" />

						<div className="columns-scope">
							<Typography
								variant="uppercase"
								size="small"
								weight="medium"
								color="main"
								as="p"
								marginBottom={4}
								textOverflow="wrap"
							>
								Columns
							</Typography>
							<RadioGroup
								color="primary"
								value={columnsScope}
								onChange={setColumnsScope}
								items={[
									{ value: DownloadColumnsScopes.ALL, label: 'All' },
									{ value: DownloadColumnsScopes.SELECTED, label: 'Selected' },
								]}
							/>
						</div>
					</>
				)}

				<Button
					variant="solid"
					color="primary"
					prefix={<Download size={16} />}
					size="md"
					width="100%"
					onClick={handleExport}
					loading={isDownloading}
				>
					Export
				</Button>
			</div>
		),
		[
			exportFormat,
			rowLimit,
			columnsScope,
			isDownloading,
			handleExport,
			dataSource,
		],
	);

	return (
		<Tooltip title={isPopoverOpen ? undefined : 'Download'} side="top">
			<span>
				<Popover
					handle={popover}
					side="bottom"
					align="end"
					aria-label="Export options"
					onOpenChange={setIsPopoverOpen}
					nativeButton
					trigger={
						<Button
							variant="ghost"
							color="secondary"
							size="sm"
							icon
							aria-label="Download"
							testId={`periscope-btn-download-${dataSource}`}
							loading={isDownloading}
						>
							<Download size={14} />
						</Button>
					}
				>
					{popoverContent}
				</Popover>
			</span>
		</Tooltip>
	);
}
