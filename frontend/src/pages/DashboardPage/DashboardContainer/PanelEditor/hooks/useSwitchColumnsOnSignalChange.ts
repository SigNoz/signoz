import { useEffect, useRef } from 'react';

import type {
	DashboardtypesPanelSpecDTO,
	TelemetrytypesSignalDTO,
	TelemetrytypesSourceDTO,
	TelemetrytypesTelemetryFieldKeyDTO,
} from 'api/generated/services/sigNoz.schemas';

import {
	defaultColumnsForSignal,
	readSelectFields,
	writeSelectFields,
} from '../ListColumnsEditor/selectFields';

export interface UseSwitchColumnsOnSignalChangeArgs {
	/** Gate so the switch only runs for the List kind (the only one with columns). */
	enabled: boolean;
	/** The panel's current telemetry signal (logs / traces / metrics). */
	signal: TelemetrytypesSignalDTO;
	/** The source within the signal (audit logs share the logs signal). */
	source?: TelemetrytypesSourceDTO;
	spec: DashboardtypesPanelSpecDTO;
	onChangeSpec: (next: DashboardtypesPanelSpecDTO) => void;
}

/**
 * Swaps the List panel's columns when the telemetry signal or source changes. V2
 * stores a single `selectFields`, so each signal's columns are stashed and restored
 * on switch-back; a signal seen for the first time gets the datasource defaults (V1
 * parity).
 */
export function useSwitchColumnsOnSignalChange({
	enabled,
	signal,
	source,
	spec,
	onChangeSpec,
}: UseSwitchColumnsOnSignalChangeArgs): void {
	const key = source ? `${signal}:${source}` : signal;
	const prevSignalRef = useRef(key);
	const columnsBySignalRef = useRef<
		Map<string, TelemetrytypesTelemetryFieldKeyDTO[]>
	>(new Map());

	useEffect(() => {
		if (!enabled) {
			return;
		}
		const prev = prevSignalRef.current;
		// Track only real signals: a transient `undefined` (mid query-edit) must
		// not become `prev`, or stash/restore would lose a step.
		prevSignalRef.current = key;

		if (!prev || prev === key) {
			return;
		}

		// Stash the leaving signal's columns; restore the entering one's, or its
		// datasource defaults the first time it's seen.
		columnsBySignalRef.current.set(prev, readSelectFields(spec));
		const restored =
			columnsBySignalRef.current.get(key) ??
			defaultColumnsForSignal(signal, source);
		onChangeSpec(writeSelectFields(spec, restored));
	}, [enabled, key, signal, source, spec, onChangeSpec]);
}
