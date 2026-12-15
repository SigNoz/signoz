import { useMutation, UseMutationResult } from 'react-query';
import { useAppContext } from 'providers/App/App';

import { updateMockNotificationTemplate } from '../mocks';
import type {
	PostableNotificationTemplate,
	UpdateNotificationTemplate200,
} from '../types';

export type UpdateNotificationTemplateVariables = {
	pathParams: { id: string };
	data: PostableNotificationTemplate;
};

/** Shaped like the orval hook the API will generate; only the body swaps. */
export function useUpdateNotificationTemplate(): UseMutationResult<
	UpdateNotificationTemplate200,
	Error,
	UpdateNotificationTemplateVariables
> {
	const { user } = useAppContext();

	return useMutation<
		UpdateNotificationTemplate200,
		Error,
		UpdateNotificationTemplateVariables
	>({
		mutationKey: ['updateNotificationTemplate'],
		mutationFn: ({ pathParams, data }) =>
			updateMockNotificationTemplate(pathParams.id, data, user.email),
	});
}
