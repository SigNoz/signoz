import { rangeUtil } from '@grafana/data';

import { type AppearanceFieldStatus, FieldSource } from './types';

export const PANEL_DEFAULT_TEXT = 'Panel default';

interface StatusProps {
	field: { aside?: string; changed: boolean; onReset: () => void };
	tiles: { inherited: boolean; disabled: boolean };
}

/** A field's status as its heading and its tiles show it. */
export function getStatusProps({
	changed,
	onReset,
	source,
}: AppearanceFieldStatus): StatusProps {
	return {
		field: {
			aside: source === FieldSource.PANEL ? PANEL_DEFAULT_TEXT : undefined,
			changed,
			onReset,
		},
		tiles: {
			inherited: source === FieldSource.PANEL,
			disabled: source === FieldSource.STACK,
		},
	};
}

const DEFAULT_DISCONNECT_DURATION = '1m';

/** The step interval (smallest meaningful gap), else 1m. */
export function defaultDisconnectDuration(stepInterval?: number): string {
	return stepInterval && stepInterval > 0
		? rangeUtil.secondsToHms(stepInterval)
		: DEFAULT_DISCONNECT_DURATION;
}

export function formatOpacity(opacity: number): string {
	return `${Math.round(opacity * 100)}%`;
}

export function formatPointSize(size: number): string {
	return `${size} px`;
}

export function formatPointSizeRange([min, max]: [number, number]): string {
	return `${min}–${max} px`;
}
