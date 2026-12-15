import { useMutation, UseMutationResult } from 'react-query';

import { deleteMockNotificationTemplate } from '../mocks';

export type DeleteNotificationTemplateVariables = {
	pathParams: { id: string };
};

/** Shaped like the orval hook the API will generate; only the body swaps. */
export function useDeleteNotificationTemplate(): UseMutationResult<
	void,
	Error,
	DeleteNotificationTemplateVariables
> {
	return useMutation<void, Error, DeleteNotificationTemplateVariables>({
		mutationKey: ['deleteNotificationTemplate'],
		mutationFn: ({ pathParams }) => deleteMockNotificationTemplate(pathParams.id),
	});
}
