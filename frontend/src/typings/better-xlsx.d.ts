/** The part of `better-xlsx` the app uses; the package ships no types. */
declare module 'better-xlsx' {
	interface CellStyle {
		border: Record<
			| 'top'
			| 'topColor'
			| 'right'
			| 'rightColor'
			| 'bottom'
			| 'bottomColor'
			| 'left'
			| 'leftColor',
			string
		>;
		fill: { patternType: string; fgColor: string };
		font: { name: string; size: number; color: string; bold: boolean };
		align: { h: string; v: string; wrapText: boolean };
	}

	export interface Cell {
		value: string | number;
		numFmt: string;
		style: CellStyle;
	}

	export interface Row {
		cells: Cell[];
		addCell(): Cell;
		setHeightCM(height: number): void;
	}

	export interface Sheet {
		rows: Row[];
		addRow(): Row;
		setColWidth(start: number, end: number, width: number): void;
	}

	export class File {
		sheets: Sheet[];
		addSheet(name: string): Sheet;
		saveAs(type: 'blob', compress?: boolean): Promise<Blob>;
	}
}
