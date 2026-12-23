import { downloadFile } from './downloadFile';

const XLSX_MIME =
	'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

const HEADER_BACKGROUND = 'FF88C849';
const HEADER_FOREGROUND = 'FF333333';
const BORDER_COLOR = 'FF000000';
const FONT_NAME = 'Arial';
const FONT_SIZE = 12;
const COLUMN_WIDTH = 20;
const ROW_HEIGHT_CM = 1;
const MAX_PERCENT_DECIMALS = 4;

export interface ExcelColumn {
	title: string;
	key: string;
}

interface ExcelCell {
	value: string | number;
	numFmt?: string;
}

/** `12.5%` becomes the number 0.125 shown as `0.0%`, so the sheet can sum it. */
export function toExcelCell(raw: string | undefined): ExcelCell {
	const text = raw ?? '';
	const digits = text.endsWith('%') ? text.slice(0, -1).trim() : '';
	const percent = Number(digits);

	if (digits === '' || Number.isNaN(percent)) {
		return { value: text };
	}

	const decimals = Math.min(
		digits.split('.')[1]?.length ?? 0,
		MAX_PERCENT_DECIMALS,
	);
	return {
		value: percent / 100,
		numFmt: decimals === 0 ? '0%' : `0.${'0'.repeat(decimals)}%`,
	};
}

export async function exportExcel(
	rows: Record<string, string>[],
	columns: ExcelColumn[],
	fileName: string,
): Promise<void> {
	const { File } = await import('better-xlsx');
	const file = new File();
	const sheet = file.addSheet(fileName);

	// Before any row: a cell without a column adds its own, and Excel rejects a
	// sheet that defines a column twice.
	if (columns.length > 0) {
		sheet.setColWidth(0, columns.length - 1, COLUMN_WIDTH);
	}

	const header = sheet.addRow();
	header.setHeightCM(ROW_HEIGHT_CM);
	columns.forEach(({ title }) => {
		const cell = header.addCell();
		cell.value = title;
		const { style } = cell;
		style.font.name = FONT_NAME;
		style.font.size = FONT_SIZE;
		style.font.color = HEADER_FOREGROUND;
		style.font.bold = true;
		style.fill.patternType = 'solid';
		style.fill.fgColor = HEADER_BACKGROUND;
		style.border.top = 'thin';
		style.border.topColor = BORDER_COLOR;
		style.border.right = 'thin';
		style.border.rightColor = BORDER_COLOR;
		style.border.bottom = 'thin';
		style.border.bottomColor = BORDER_COLOR;
		style.border.left = 'thin';
		style.border.leftColor = BORDER_COLOR;
		style.align.h = 'left';
		style.align.v = 'center';
		style.align.wrapText = true;
	});

	rows.forEach((data) => {
		const row = sheet.addRow();
		row.setHeightCM(ROW_HEIGHT_CM);
		columns.forEach(({ key }) => {
			const cell = row.addCell();
			const { value, numFmt } = toExcelCell(data[key]);
			cell.value = value;
			if (numFmt) {
				cell.numFmt = numFmt;
			}
			cell.style.font.name = FONT_NAME;
			cell.style.font.size = FONT_SIZE;
			cell.style.align.v = 'bottom';
			cell.style.align.wrapText = true;
		});
	});

	const blob = await file.saveAs('blob', true);
	downloadFile(blob, `${fileName}.xlsx`, XLSX_MIME);
}
