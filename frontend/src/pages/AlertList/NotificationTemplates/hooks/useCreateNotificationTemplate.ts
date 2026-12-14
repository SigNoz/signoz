import { useMutation, UseMutationResult } from 'react-query';
import { useAppContext } from 'providers/App/App';

import { createMockNotificationTemplate } from '../mocks';
import type {
	CreateNotificationTemplate201,
	PostableNotificationTemplate,
} from '../types';

export type CreateNotificationTemplateVariables = {
	data: PostableNotificationTemplate;
};

/** Shaped like the orval hook the API will generate; only the body swaps. */
export function useCreateNotificationTemplate(): UseMutationResult<
	CreateNotificationTemplate201,
	Error,
	CreateNotificationTemplateVariables
> {
	const { user } = useAppContext();

	return useMutation<
		CreateNotificationTemplate201,
		Error,
		CreateNotificationTemplateVariables
	>({
		mutationKey: ['createNotificationTemplate'],
		mutationFn: ({ data }) => createMockNotificationTemplate(data, user.email),
	});
}
