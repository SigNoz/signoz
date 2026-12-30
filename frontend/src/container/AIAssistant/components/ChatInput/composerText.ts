import {
	EMPTY_MESSAGE_TOOLTIP,
	FINISH_EDIT_TOOLTIP,
	MAX_MESSAGE_LENGTH,
} from '../../constants';

export const capText = (value: string): string =>
	value.slice(0, MAX_MESSAGE_LENGTH);

/** Text kept from an ended edit can pass the limit. It may only shrink, so its end is never cut. */
export const nextText = (value: string, previous: string): string => {
	if (value.length <= previous.length) {
		return value;
	}
	return previous.length > MAX_MESSAGE_LENGTH ? previous : capText(value);
};

export const isTooLong = (text: string): boolean =>
	text.trim().length > MAX_MESSAGE_LENGTH;

/**
 * Why the add-context button is off. Nothing while it is on: losing its hint re-creates the button,
 * and an open picker then loses its place.
 */
export const addContextHint = (
	isEditing: boolean,
	isDisabled = false,
	disabledTooltip?: string,
): string | undefined => {
	if (isEditing) {
		return FINISH_EDIT_TOOLTIP;
	}
	return isDisabled ? disabledTooltip : undefined;
};

/** Why the send button is off. */
export const submitHint = (text: string, disabledTooltip?: string): string =>
	disabledTooltip ??
	(isTooLong(text) ? 'Shorten the message first' : EMPTY_MESSAGE_TOOLTIP);
