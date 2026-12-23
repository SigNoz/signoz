import {
	type ContextNodeDTO,
	type DataViewDTO,
	type EditorStateDTO,
	type SeriesPointSelectionDTO,
	type TimeRangeDTO,
	KnownDataViewKeyDTO,
} from '@signozhq/noz-client';
import type {
	DashboardtypesPanelDTO,
	DashboardtypesPanelSpecDTO,
	DashboardtypesQueryDTO,
	Querybuildertypesv5QueryRangeRequestDTO,
} from 'api/generated/services/sigNoz.schemas';
import { toDataShape } from 'container/AIAssistant/pageContext/utils/dataShapes';
import { toSharedSignal } from 'container/AIAssistant/pageContext/utils/signals';
import { toPageTime } from 'container/AIAssistant/pageContext/utils/time';
import type {
	CustomTimeType,
	Time,
} from 'container/TopNav/DateTimeSelectionV2/types';
import { isEqual } from 'lodash-es';

import { getBuilderQueries } from '../Panels/utils/getBuilderQueries';
import { toPanelType } from '../Panels/types/panelKind';
import type { PanelQueryTimeOverride } from '../hooks/usePanelQuery';
import { panelHasFixedTimePreference } from '../hooks/resolvePanelTimeWindow';
import { toQueryEnvelopes } from '../queryV5/buildQueryRangeRequest';
import { panelTypeToRequestType } from '../queryV5/persesQueryAdapters';

export interface PanelViewInput {
	key: KnownDataViewKeyDTO.panel_chart | KnownDataViewKeyDTO.panel_preview;
	/** Send the query the panel ran; the model reads a saved panel's query from the dashboard. */
	sendQuery: boolean;
	/** The view's own window, when it differs from the page's. */
	time?: TimeRangeDTO;
	/** The pinned tooltip's point. */
	point?: SeriesPointSelectionDTO;
}

export interface PanelNodeInput {
	/** Absent for a panel that isn't saved yet. */
	panelId?: string;
	/** What the screen shows, saved or not. */
	spec: DashboardtypesPanelSpecDTO;
	/** Absent for a text panel, which has no query or signal. */
	view?: PanelViewInput;
	editor?: EditorStateDTO;
}

// A table has a unit per column, not one for the panel.
function panelUnit({ plugin }: DashboardtypesPanelSpecDTO): string | undefined {
	const formatting =
		'formatting' in plugin.spec ? plugin.spec.formatting : undefined;
	return (formatting && 'unit' in formatting && formatting.unit) || undefined;
}

function panelSignal(queries: DashboardtypesQueryDTO[]): string | undefined {
	return toSharedSignal(getBuilderQueries(queries).map(({ signal }) => signal));
}

function toPanelDataView(
	spec: DashboardtypesPanelSpecDTO,
	{ key, sendQuery, time, point }: PanelViewInput,
): DataViewDTO {
	const panelType = toPanelType(spec.plugin.kind);
	const queries = sendQuery ? toQueryEnvelopes(spec.queries) : [];
	return {
		key,
		shape: toDataShape(panelType),
		signal: panelSignal(spec.queries),
		unit: panelUnit(spec),
		focused: true,
		time,
		selections: point ? [point] : undefined,
		query: queries.length
			? {
					compositeQuery: { queries },
					requestType: panelTypeToRequestType(panelType),
				}
			: undefined,
	};
}

/** The panel as one active-path node: what it is, and what the screen shows of it. */
export function toPanelNode({
	panelId,
	spec,
	view,
	editor,
}: PanelNodeInput): ContextNodeDTO {
	return {
		target: {
			kind: 'dashboard_panel',
			resourceId: panelId,
			resourceName: spec.display.name || undefined,
		},
		state: {
			editor,
			dataViews: view ? [toPanelDataView(spec, view)] : undefined,
		},
	};
}

/** Compared as V5 envelopes, like the editor's dirty check: wrappers that unwrap alike are equal. */
export function hasPanelQueryChanged(
	saved: DashboardtypesQueryDTO[],
	shown: DashboardtypesQueryDTO[],
): boolean {
	return !isEqual(toQueryEnvelopes(saved), toQueryEnvelopes(shown));
}

/** A view's own window; absent only when it equals the page's window at Send. */
export function toViewTimeRange(
	interval: Time | CustomTimeType,
	{ startMs, endMs }: PanelQueryTimeOverride,
	pageTime: string,
): TimeRangeDTO | undefined {
	const page = toPageTime(pageTime);
	if (page?.startMs === startMs && page.endMs === endMs) {
		return undefined;
	}
	return interval === 'custom'
		? { mode: 'range', startMs, endMs }
		: { mode: 'range', startMs, endMs, preset: interval };
}

/** A panel pinned to its own time preference: the window its preview fetched, not one recomputed at Send. */
export function toPreferenceTimeRange(
	panel: DashboardtypesPanelDTO,
	previewRequest: Querybuildertypesv5QueryRangeRequestDTO | undefined,
): TimeRangeDTO | undefined {
	const { start, end } = previewRequest ?? {};
	if (!start || !end || !panelHasFixedTimePreference(panel)) {
		return undefined;
	}
	return { mode: 'range', startMs: start, endMs: end };
}
