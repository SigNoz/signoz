import {
	Atom,
	Binoculars,
	SquareMousePointer,
	Terminal,
} from '@signozhq/icons';
import { ExplorerViews } from 'pages/LogsExplorer/utils';

export interface ToolbarViewConfig {
	icon: typeof Atom;
	label: string;
	testId: string;
}

export const TOOLBAR_VIEW_CONFIG: Record<string, ToolbarViewConfig> = {
	[ExplorerViews.LIST]: {
		icon: SquareMousePointer,
		label: 'List View',
		testId: 'search-view',
	},
	[ExplorerViews.TRACE]: {
		icon: SquareMousePointer,
		label: 'Trace View',
		testId: 'trace-view',
	},
	[ExplorerViews.TIMESERIES]: {
		icon: Atom,
		label: 'Time Series',
		testId: 'query-builder-view',
	},
	[ExplorerViews.CLICKHOUSE]: {
		icon: Terminal,
		label: 'Clickhouse',
		testId: 'clickhouse-view',
	},
	[ExplorerViews.TABLE]: {
		icon: Binoculars,
		label: 'Table',
		testId: 'query-builder-view-v2',
	},
};
