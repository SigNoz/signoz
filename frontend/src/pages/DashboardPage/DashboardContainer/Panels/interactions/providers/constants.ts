import { breakoutProvider } from './breakout';
import { exploreProvider } from './explore';
import { filterProvider } from './filter';
import { linksProvider } from './links';
import type { ActionSource } from './types';
import { variablesProvider } from './variables';

/** The built-in sources, in menu order. */
export const DEFAULT_DRILLDOWN_SOURCES: readonly ActionSource[] = [
	{ id: 'variables', provide: variablesProvider, needsBuilderQuery: true },
	{ id: 'explore', provide: exploreProvider, needsBuilderQuery: true },
	{ id: 'breakout', provide: breakoutProvider, needsBuilderQuery: true },
	{ id: 'links', provide: linksProvider, needsBuilderQuery: true },
	{
		id: 'filter',
		provide: filterProvider,
		needsBuilderQuery: true,
		target: 'group',
	},
];
