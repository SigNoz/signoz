import { useCallback } from 'react';
import {
	isTemplateField,
	TemplateField,
} from 'container/CreateAlertChannels/channelConfig';
import { ChannelKind } from 'container/CreateAlertChannels/types';

export function useTemplateFieldVisibility(
	kind: ChannelKind,
	hideTemplateFields: boolean,
): (field: TemplateField) => boolean {
	return useCallback(
		(field: TemplateField) => hideTemplateFields && isTemplateField(kind, field),
		[kind, hideTemplateFields],
	);
}
