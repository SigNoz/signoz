import type {
	ActivePathDTO,
	ContextStateDTO,
	ContextTargetRefDTO,
} from '@signozhq/noz-client';
import type ROUTES from 'constants/routes';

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
	surface: string | null;
	activeViewPath: string[];
}

export type RouteKey = keyof typeof ROUTES;

export interface SurfaceLocation {
	pathname: string;
	search: string;
}

/** What a screen knows about itself that the URL doesn't carry. */
export interface AssistantScreenState {
	/** The logs explorer is streaming live logs. */
	liveMode?: boolean;
}
