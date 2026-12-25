// Ported from @grafana/data 11.6.15 (Grafana Labs, Apache-2.0). Modified by SigNoz.

export interface FormattedValue {
	text: string;
	prefix?: string;
	suffix?: string;
}

export type ValueFormatter = (
	value: number,
	decimals?: number | null,
) => FormattedValue;
