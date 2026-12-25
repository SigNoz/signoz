import { TelemetryFieldKey } from 'api/v5/v5';

export type LogViewMode = 'raw' | 'table' | 'list';

export enum FontSize {
	SMALL = 'small',
	MEDIUM = 'medium',
	LARGE = 'large',
}

interface FontSizeProps {
	value: FontSize;
	onChange: (val: FontSize) => void;
}
export interface OptionsQuery {
	selectColumns: TelemetryFieldKey[];
	maxLines: number;
	format: LogViewMode;
	fontSize: FontSize;
	version?: number;
}

export interface InitialOptions extends Omit<
	Partial<OptionsQuery>,
	'selectColumns'
> {
	selectColumns?: string[];
}

export interface ColumnOption {
	label: string;
	value: string;
}

export type OptionsMenuConfig = {
	format?: {
		value: LogViewMode;
		onChange: (value: LogViewMode) => void;
	};
	maxLines?: {
		value: number;
		onChange: (value: string | number | null) => void;
	};
	fontSize?: FontSizeProps;
	addColumn?: {
		options: ColumnOption[];
		onSelect: (key: string) => void;
		onFocus: () => void;
		onSearch: (searchText: string) => void;
		onBlur: () => void;
		isFetching: boolean;
		value: TelemetryFieldKey[];
		onRemove: (key: string) => void;
		onReorder: (orderedIds: string[]) => void;
	};
	fieldsSelector?: {
		value: TelemetryFieldKey[];
		onFieldsChange: (next: TelemetryFieldKey[]) => void;
	};
};
