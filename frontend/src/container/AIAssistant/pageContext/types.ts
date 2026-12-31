import type {
	ActivePathDTO,
	ContextStateDTO,
	ContextTargetRefDTO,
	KnownAssistantSurfaceDTO,
} from '@signozhq/noz-client';
import type { AppRoutes } from 'AppRoutes/routes';

/** Page state one owner adds; `activeViewPath` comes from the page store instead. */
export type AssistantPartState = Omit<ContextStateDTO, 'activeViewPath'>;

/** What one mounted owner adds to the page context when the user presses Send. */
export interface AssistantContextPart {
	root?: ContextTargetRefDTO;
	state?: AssistantPartState;
	/** One opened thing, as a chain of nodes below `root`, outermost first. */
	path?: ActivePathDTO['nodes'];
}

export type AssistantContextGetter = () => AssistantContextPart | null;

export interface RegisteredPart {
	id: string;
	part: AssistantContextPart;
}

export interface AssistantPageInput {
	surface: KnownAssistantSurfaceDTO | null;
	activeViewPath: string[];
}

export type RouteKey = AppRoutes['key'];

/** Routes whose surface depends on more of the URL than the route itself. */
export type UrlSurfaceRouteKey = Extract<
	RouteKey,
	| 'LIST_ALL_ALERT'
	| 'SETTINGS'
	| 'LOGS'
	| 'INFRASTRUCTURE_MONITORING_HOSTS'
	| 'INFRASTRUCTURE_MONITORING_KUBERNETES'
>;

export interface SurfaceLocation {
	pathname: string;
	search: string;
}

/** What a screen knows about itself that the URL doesn't carry. */
export interface AssistantScreenState {
	/** The logs explorer is streaming live logs. */
	isLiveMode?: boolean;
}
