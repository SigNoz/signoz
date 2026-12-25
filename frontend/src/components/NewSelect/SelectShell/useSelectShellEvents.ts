import {
	type FocusEvent,
	type KeyboardEvent,
	type MouseEvent,
	type RefObject,
	useEffect,
	useRef,
} from 'react';

import type { SelectShellProps } from './types';

type UseSelectShellEventsArgs = Pick<
	SelectShellProps,
	'rootRef' | 'inputRef' | 'open' | 'onOpenChange' | 'disabled' | 'onKeyDown'
> & { popupRef: RefObject<HTMLElement | null> };

interface UseSelectShellEventsReturn {
	onMouseDown: (event: MouseEvent) => void;
	onPopupMouseDown: (event: MouseEvent) => void;
	onBlur: (event: FocusEvent) => void;
	onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
}

const contains = (
	ref: RefObject<HTMLElement | null>,
	target: EventTarget | null,
): boolean => target instanceof Node && ref.current?.contains(target) === true;

/** What opens, closes and focuses a select, whatever its list holds. */
export function useSelectShellEvents({
	rootRef,
	inputRef,
	popupRef,
	open,
	onOpenChange,
	disabled,
	onKeyDown,
}: UseSelectShellEventsArgs): UseSelectShellEventsReturn {
	const isPopupPressRef = useRef(false);

	useEffect(() => {
		if (!open) {
			return undefined;
		}
		const closeOnOutsidePress = (event: globalThis.MouseEvent): void => {
			if (!contains(rootRef, event.target) && !contains(popupRef, event.target)) {
				onOpenChange(false);
			}
		};
		document.addEventListener('mousedown', closeOnOutsidePress, true);
		return (): void =>
			document.removeEventListener('mousedown', closeOnOutsidePress, true);
	}, [open, onOpenChange, rootRef, popupRef]);

	return {
		onMouseDown: (event): void => {
			if (disabled || event.button !== 0) {
				return;
			}
			const isInput = event.target === inputRef.current;
			if (!isInput) {
				event.preventDefault();
				inputRef.current?.focus();
			}
			if (!open) {
				onOpenChange(true);
			} else if (!isInput) {
				onOpenChange(false);
			}
		},
		onPopupMouseDown: (event): void => {
			event.stopPropagation();
			// Dragging the resize handle or following a link takes the focus out of the
			// field, and must not count as leaving the select.
			isPopupPressRef.current = true;
			window.setTimeout(() => {
				isPopupPressRef.current = false;
			}, 0);
		},
		onBlur: (event): void => {
			if (
				isPopupPressRef.current ||
				contains(rootRef, event.relatedTarget) ||
				contains(popupRef, event.relatedTarget)
			) {
				return;
			}
			onOpenChange(false);
		},
		onKeyDown: (event): void => {
			if (disabled) {
				return;
			}
			if (!open && event.key === 'Enter') {
				event.preventDefault();
				onOpenChange(true);
				return;
			}
			onKeyDown?.(event);
		},
	};
}
