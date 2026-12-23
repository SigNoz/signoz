import type { SelectPlacement } from './types';

const GAP = 4;

export interface PopupPosition {
	top: number;
	left: number;
	width: number;
}

/** Whether the popup goes above: as asked, unless only the other side has room. */
const opensAbove = (
	trigger: DOMRect,
	popupHeight: number,
	placement: SelectPlacement,
): boolean => {
	const needed = popupHeight + GAP;
	const above = trigger.top;
	const below = window.innerHeight - trigger.bottom;

	return placement.startsWith('top')
		? above >= needed || above >= below
		: below < needed && above > below;
};

/** Where an absolutely positioned popup lands, relative to its offset parent. */
export const getPopupPosition = (
	triggerElement: HTMLElement,
	popupElement: HTMLElement,
	placement: SelectPlacement,
): PopupPosition => {
	const trigger = triggerElement.getBoundingClientRect();
	const popup = popupElement.getBoundingClientRect();
	const parent = popupElement.offsetParent ?? document.body;
	const origin = parent.getBoundingClientRect();
	const toParentTop = parent.scrollTop - parent.clientTop - origin.top;
	const toParentLeft = parent.scrollLeft - parent.clientLeft - origin.left;

	return {
		top:
			(opensAbove(trigger, popup.height, placement)
				? trigger.top - GAP - popup.height
				: trigger.bottom + GAP) + toParentTop,
		left:
			(placement.endsWith('Right') ? trigger.right - popup.width : trigger.left) +
			toParentLeft,
		width: trigger.width,
	};
};
