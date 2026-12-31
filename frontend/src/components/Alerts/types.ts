export interface FilterValue {
	value: string;
}

export interface AlertWithLabels {
	labels?: Record<string, string>;
}

export interface LabelFilter {
	key: string;
	values: string[];
}
