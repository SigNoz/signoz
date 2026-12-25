// eslint-disable-next-line no-restricted-imports -- the container belongs to one subtree, not to app state
import { createContext, type RefObject, useContext } from 'react';

export type PopupContainer = HTMLElement | RefObject<HTMLElement | null>;

/**
 * Element the popups of a query builder render into. Set by hosts that render the
 * builder inside a clipped/portaled surface: the panel editor's `overflow:hidden`
 * resizable pane, or the View modal's focus-trapped dialog.
 */
export const PopupContainerContext = createContext<PopupContainer | undefined>(
	undefined,
);

/** The host's container as given, for a component with a `container` prop. */
export function usePopupContainer(): PopupContainer | undefined {
	return useContext(PopupContainerContext);
}
