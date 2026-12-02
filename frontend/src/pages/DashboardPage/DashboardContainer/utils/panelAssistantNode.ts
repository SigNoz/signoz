import {
	type ContextNodeDTO,
	type DataViewDTO,
	type EditorStateDTO,
	type SeriesPointSelectionDTO,
	type TimeRangeDTO,
	KnownDataViewKeyDTO,
} from '@signozhq/noz-client';
import type {
	DashboardtypesPanelSpecDTO,
	DashboardtypesQueryDTO,
} from 'api/generated/services/sigNoz.schemas';
import { toDataShape } from 'container/AIAssistant/pageContext/utils/dataShapes';
import type {
	CustomTimeType,
	Time,
} from 'container/TopNav/DateTimeSelectionV2/types';
import { isEqual } from 'lodash-es';
import { NANO_SECOND_MULTIPLIER, parseCustomTimeRange } from 'store/globalTime';

import { getBuilderQueries } from '../Panels/utils/getBuilderQueries';
import { toPanelType } from '../Panels/types/panelKind';
import type { PanelQueryTimeOverride } from '../hooks/usePanelQuery';
import { toQueryEnvelopes } from '../queryV5/buildQueryRangeRequest';
import { panelTypeToRequestType } from '../queryV5/persesQueryAdapters';

export interface PanelViewInput {
	key: KnownDataViewKeyDTO.panel_chart | KnownDataViewKeyDTO.panel_preview;
	/** Send the query the panel ran; the model reads a saved panel's query from the dashboard. */
	withQuery: boolean;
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
	const signals = new Set(
		getBuilderQueries(queries).map(({ signal }) => signal),
	);
	return signals.size === 1 ? [...signals][0] : undefined;
}

function toPanelDataView(
	spec: DashboardtypesPanelSpecDTO,
	{ key, withQuery, time, point }: PanelViewInput,
): DataViewDTO {
	const panelType = toPanelType(spec.plugin.kind);
	const queries = withQuery ? toQueryEnvelopes(spec.queries) : [];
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

/** A view's own window, absent when it shows the page's; a custom page range is `<minNs>||_||<maxNs>`. */
export function toViewTimeRange(
	interval: Time | CustomTimeType,
	{ startMs, endMs }: PanelQueryTimeOverride,
	pageTime: string,
): TimeRangeDTO | undefined {
	if (interval !== 'custom') {
		return interval === pageTime
			? undefined
			: { mode: 'range', startMs, endMs, preset: interval };
	}
	const page = parseCustomTimeRange(pageTime);
	const isPageWindow =
		!!page &&
		Math.floor(page.minTime / NANO_SECOND_MULTIPLIER) === startMs &&
		Math.floor(page.maxTime / NANO_SECOND_MULTIPLIER) === endMs;
	return isPageWindow ? undefined : { mode: 'range', startMs, endMs };
}
