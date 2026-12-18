import { useQueryClient } from 'react-query';
import { useForm, UseFormReturn } from 'react-hook-form';
import {
	invalidateGetNotificationTemplate,
	invalidateListNotificationTemplates,
	useCreateNotificationTemplate,
	useUpdateNotificationTemplate,
} from 'api/generated/services/notificationtemplates';
import { useNotifications } from 'hooks/useNotifications';

import type { NotificationTemplate } from '../../types';
import { templateErrorMessage } from '../../utils';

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
					description: template.description ?? '',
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
				const { alertType: _alertType, ...updatable } = values;
				await updateTemplate({ pathParams: { id: template.id }, data: updatable });
				await invalidateGetNotificationTemplate(queryClient, { id: template.id });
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
				description: templateErrorMessage(error),
			});
		}
	});

	return { form, onSave, isSaving: isCreating || isUpdating };
}
