import {
	type ContextNodeDTO,
	type DataViewDTO,
	DataShapeDTO,
	KnownAssistantSurfaceDTO,
	type PageContextDTO,
	type SeriesPointSelectionDTO,
	type TimeRangeDTO,
} from '@signozhq/noz-client';

import type { AssistantContextGetter } from '../../types';
import {
	focusAssistantContext,
	registerAssistantContext,
	snapshotAssistantContext,
} from '../usePageContextStore';

export const SURFACE = KnownAssistantSurfaceDTO.dashboarddetail;
export const TIME: TimeRangeDTO = {
	mode: 'range',
	startMs: 1795946400000,
	endMs: 1795950000000,
	preset: '1h',
};
export const POINT: SeriesPointSelectionDTO = {
	kind: 'series_point',
	atMs: 1795948200000,
	value: 812,
};

const cleanups: (() => void)[] = [];

export function register(
	id: string,
	getter: AssistantContextGetter,
): () => void {
	const cleanup = registerAssistantContext(id, getter);
	cleanups.push(cleanup);
	return cleanup;
}

export function focus(id: string): () => void {
	const cleanup = focusAssistantContext(id);
	cleanups.push(cleanup);
	return cleanup;
}

export function snapshot(activeViewPath: string[] = []): PageContextDTO {
	const page = snapshotAssistantContext({
		surface: SURFACE,
		activeViewPath,
	});
	if (!page) {
		throw new Error('expected a page');
	}
	return page;
}

export function firstDataView(): DataViewDTO | undefined {
	return snapshot().state?.dataViews?.[0];
}

/** The first path's nodes; a focused path always comes first. */
export function openNodes(): ContextNodeDTO[] | undefined {
	return snapshot().activePaths?.[0].nodes;
}

export function panelNode(
	id: string,
	view?: Partial<DataViewDTO>,
): ContextNodeDTO {
	return {
		target: { kind: 'dashboard_panel', resourceId: id },
		state: view
			? {
					dataViews: [
						{ key: 'panel_chart', shape: DataShapeDTO.timeseries, ...view },
					],
				}
			: undefined,
	};
}

export function cleanUpRegistrations(): void {
	cleanups.splice(0).forEach((cleanup) => cleanup());
}
