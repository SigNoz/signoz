import { Copy, Link, PenLine, Trash2 } from '@signozhq/icons';
import {
	SavedviewtypesSchemaVersionDTO,
	SavedviewtypesSourceDTO,
} from 'api/generated/services/sigNoz.schemas';
import { QueryParams } from 'constants/query';
import ROUTES from 'constants/routes';
import { TRACE_ID_PARAM } from 'pages/TraceDetailsV3/constants';
import {
	buildSavedViewDeletePermission,
	buildSavedViewUpdatePermission,
} from 'lib/authz/hooks/useAuthZ/permissions/saved-view.permissions';

import { SavedViewRowActionConfig, SaveViewModalMode } from './types';

export const SAVED_VIEW_SCHEMA_VERSION = SavedviewtypesSchemaVersionDTO.v2;

// What selecting a view writes to the url, so clearing it removes exactly these.
export const SAVED_VIEW_URL_PARAMS = [
	QueryParams.viewKey,
	QueryParams.viewName,
	QueryParams.compositeQuery,
	QueryParams.panelTypes,
];

// A url with one of these opens a row (a link someone shared), so the explorer keeps it
// instead of restoring the last used view.
export const ROW_LINK_PARAMS: Record<SavedviewtypesSourceDTO, string[]> = {
	[SavedviewtypesSourceDTO.traces]: [TRACE_ID_PARAM],
	[SavedviewtypesSourceDTO.logs]: [],
	[SavedviewtypesSourceDTO.metrics]: [],
	[SavedviewtypesSourceDTO.meter]: [],
	[SavedviewtypesSourceDTO.ai_observability]: [],
	[SavedviewtypesSourceDTO.audit]: [],
};

export const SOURCEPAGE_VS_ROUTES: {
	[key: string]: Partial<(typeof ROUTES)[keyof typeof ROUTES]>;
} = {
	logs: ROUTES.LOGS_EXPLORER,
	traces: ROUTES.TRACES_EXPLORER,
	metrics: ROUTES.METRICS_EXPLORER_EXPLORER,
	meter: ROUTES.METER_EXPLORER,
} as const;

export const MY_VIEW_NAME = 'My view';

export const SAVED_VIEW_LOAD_FAILED_NAME = 'View failed to load';

export const SAVED_VIEW_FORBIDDEN_NAME = 'No view access';

export const SAVED_VIEWS_LIST_LOADING_ROWS = 4;

export const SAVED_VIEW_HOVER_CARD_OPEN_DELAY_MS = 1000;

// Long enough for the pointer to cross from the row into the card.
export const SAVED_VIEW_HOVER_CARD_CLOSE_DELAY_MS = 150;

export const SAVED_VIEW_HOVER_CARD_WIDTH = 324;

export const SAVED_VIEW_UPDATED_AT_FORMAT = 'HH:mm:ss — MMM D, YYYY';

export const SAVE_VIEW_MODAL_TITLE: Record<SaveViewModalMode, string> = {
	create: 'Create new view',
	saveAsNew: 'Save as new view',
	edit: 'Edit view details',
};

export const SAVED_VIEW_ROW_ACTIONS: SavedViewRowActionConfig[] = [
	{ key: 'copyLink', label: 'Copy link', icon: Link },
	{ key: 'copyId', label: 'Copy ID', icon: Copy },
	{
		key: 'editDetails',
		label: 'Edit details',
		icon: PenLine,
		buildPermission: buildSavedViewUpdatePermission,
	},
	{
		key: 'delete',
		label: 'Delete',
		icon: Trash2,
		danger: true,
		hasDividerBefore: true,
		buildPermission: buildSavedViewDeletePermission,
	},
];

export const SAVED_VIEW_TOAST_POSITION = 'top-right' as const;
