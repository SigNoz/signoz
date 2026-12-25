import { File } from 'better-xlsx';

import { downloadFile } from '../downloadFile';
import { exportExcel, toExcelCell } from '../exportExcel';

jest.mock('../downloadFile', () => ({ downloadFile: jest.fn() }));

describe('toExcelCell', () => {
	it.each([
		['12%', { value: 0.12, numFmt: '0%' }],
		['12.5%', { value: 0.125, numFmt: '0.0%' }],
		['1.123456%', { value: 0.01123456, numFmt: '0.0000%' }],
	])('turns %s into a percent number', (raw, expected) => {
		expect(toExcelCell(raw)).toStrictEqual(expected);
	});

	it.each(['12 ms', 'n/a%', '%', ''])('keeps %p as text', (raw) => {
		expect(toExcelCell(raw)).toStrictEqual({ value: raw });
	});

	it('writes a missing value as an empty cell', () => {
		expect(toExcelCell(undefined)).toStrictEqual({ value: '' });
	});
});

describe('exportExcel', () => {
	it('downloads a workbook that defines each column once', async () => {
		const addSheet = jest.spyOn(File.prototype, 'addSheet');

		await exportExcel(
			[{ name: 'cart', errors: '12.5%' }],
			[
				{ title: 'Service', key: 'name' },
				{ title: 'Errors', key: 'errors' },
			],
			'services',
		);

		const [sheet] = addSheet.mock.results.map(({ value }) => value);
		expect(sheet.cols).toHaveLength(1);
		expect(sheet.cols[0]).toMatchObject({ min: 1, max: 2, width: 20 });
		expect(downloadFile).toHaveBeenCalledWith(
			expect.any(Blob),
			'services.xlsx',
			expect.stringContaining('spreadsheetml'),
		);
	});
});
