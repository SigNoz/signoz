import { useQueryClient } from 'react-query';
import { useForm, UseFormReturn } from 'react-hook-form';
import { useNotifications } from 'hooks/useNotifications';

import { useCreateNotificationTemplate } from '../../hooks/useCreateNotificationTemplate';
import { invalidateListNotificationTemplates } from '../../utils';

import {
	EMPTY_TEMPLATE_FORM,
	templateFormResolver,
	TemplateFormValues,
} from './schema';

interface UseTemplateFormResult {
	form: UseFormReturn<TemplateFormValues>;
	onSave: () => Promise<void>;
	isSaving: boolean;
}

export function useTemplateForm(onDone: () => void): UseTemplateFormResult {
	const queryClient = useQueryClient();
	const { notifications } = useNotifications();
	const { mutateAsync: createTemplate, isLoading: isSaving } =
		useCreateNotificationTemplate();

	const form = useForm<TemplateFormValues>({
		defaultValues: EMPTY_TEMPLATE_FORM,
		resolver: templateFormResolver,
	});

	const onSave = form.handleSubmit(async (values) => {
		try {
			await createTemplate({ data: values });
			await invalidateListNotificationTemplates(queryClient);
			notifications.success({
				message: 'Success',
				description: `Template "${values.name}" created`,
			});
			onDone();
		} catch (error) {
			notifications.error({
				message: 'Failed to create template',
				description: (error as Error).message,
			});
		}
	});

	return { form, onSave, isSaving };
}
