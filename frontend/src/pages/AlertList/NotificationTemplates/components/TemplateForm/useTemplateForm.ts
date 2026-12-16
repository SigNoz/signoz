import { useQueryClient } from 'react-query';
import { useForm, UseFormReturn } from 'react-hook-form';
import { useNotifications } from 'hooks/useNotifications';

import { useCreateNotificationTemplate } from '../../hooks/useCreateNotificationTemplate';
import { useUpdateNotificationTemplate } from '../../hooks/useUpdateNotificationTemplate';
import { notificationTemplateQueryKey } from '../../constants';
import type { NotificationTemplate } from '../../types';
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

/** Creates a template, or updates `template` when one is given. */
export function useTemplateForm(
	onDone: () => void,
	template?: NotificationTemplate,
): UseTemplateFormResult {
	const queryClient = useQueryClient();
	const { notifications } = useNotifications();
	const { mutateAsync: createTemplate, isLoading: isCreating } =
		useCreateNotificationTemplate();
	const { mutateAsync: updateTemplate, isLoading: isUpdating } =
		useUpdateNotificationTemplate();

	const form = useForm<TemplateFormValues>({
		defaultValues: template
			? {
					name: template.name,
					description: template.description,
					body: template.body,
					alertType: template.alertType,
					isDefault: template.isDefault,
				}
			: EMPTY_TEMPLATE_FORM,
		resolver: templateFormResolver,
	});

	const onSave = form.handleSubmit(async (values) => {
		const verb = template ? 'update' : 'create';
		try {
			if (template) {
				await updateTemplate({ pathParams: { id: template.id }, data: values });
				await queryClient.invalidateQueries({
					queryKey: notificationTemplateQueryKey(template.id),
				});
			} else {
				await createTemplate({ data: values });
			}
			await invalidateListNotificationTemplates(queryClient);
			notifications.success({
				message: 'Success',
				description: `Template "${values.name}" ${verb}d`,
			});
			onDone();
		} catch (error) {
			notifications.error({
				message: `Failed to ${verb} template`,
				description: (error as Error).message,
			});
		}
	});

	return { form, onSave, isSaving: isCreating || isUpdating };
}
