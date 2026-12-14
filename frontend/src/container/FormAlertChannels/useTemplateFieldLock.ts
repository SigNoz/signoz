import { useCallback } from 'react';
import {
	isTemplateField,
	TemplateField,
} from 'container/CreateAlertChannels/channelConfig';
import { ChannelKind } from 'container/CreateAlertChannels/types';

export function useTemplateFieldLock(
	kind: ChannelKind,
	disableTemplateFields: boolean,
): (field: TemplateField) => boolean {
	return useCallback(
		(field: TemplateField) =>
			disableTemplateFields && isTemplateField(kind, field),
		[kind, disableTemplateFields],
	);
}
