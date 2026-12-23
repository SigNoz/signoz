import { useState } from 'react';
import { CloudDownload } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';
import { Dropdown, type DropdownItemType } from '@signozhq/ui/dropdown';
import { exportExcel } from 'lib/exportData/exportExcel';
import { unparse } from 'papaparse';

import { DownloadProps } from './Download.types';

function Download({ data, isLoading, fileName }: DownloadProps): JSX.Element {
	const [isDownloading, setIsDownloading] = useState(false);

	const downloadExcelFile = async (): Promise<void> => {
		setIsDownloading(true);

		try {
			const columns = Object.keys(Object.assign({}, ...data)).map((key) => ({
				key,
				title: key
					.split('_')
					.map((word) => word.charAt(0).toUpperCase() + word.slice(1))
					.join(' '),
			}));

			await exportExcel(data, columns, fileName);
		} finally {
			setIsDownloading(false);
		}
	};

	const downloadCsvFile = (): void => {
		const csv = unparse(data);
		const csvBlob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
		const csvUrl = URL.createObjectURL(csvBlob);
		const downloadLink = document.createElement('a');
		downloadLink.href = csvUrl;
		downloadLink.download = `${fileName}.csv`;
		downloadLink.click();
		downloadLink.remove();
	};

	const items: DropdownItemType[] = [
		{
			type: 'item',
			value: 'download-as-excel',
			label: 'Excel',
			onClick: downloadExcelFile,
		},
		{
			type: 'item',
			value: 'download-as-csv',
			label: 'CSV',
			onClick: downloadCsvFile,
		},
	];

	return (
		<Dropdown items={items} nativeButton align="end" side="bottom">
			<Button
				variant="link"
				color="primary"
				size="sm"
				prefix={<CloudDownload />}
				loading={isLoading || isDownloading}
				testId="download-menu-trigger"
			>
				Download
			</Button>
		</Dropdown>
	);
}

Download.defaultProps = {
	isLoading: undefined,
};

export default Download;
