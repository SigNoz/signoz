import { useQueryClient } from 'react-query';
import { useForm, UseFormReturn } from 'react-hook-form';
import { toast } from '@signozhq/ui/toast';
import {
	useCreateNotificationTemplate,
	useUpdateNotificationTemplate,
} from 'api/generated/services/notificationtemplates';

import type { NotificationTemplate } from '../../types';
import { refreshTemplates, templateErrorMessage } from '../../utils';

import {
	EMPTY_TEMPLATE_FORM,
	templateFormResolver,
	TemplateFormValues,
} from './schema';

interface UseTemplateFormOptions {
	/** Updates this template; without it the form creates one. */
	template?: NotificationTemplate;
	/** What a new template starts with. */
	initialValues?: Partial<TemplateFormValues>;
}

interface UseTemplateFormReturn {
	form: UseFormReturn<TemplateFormValues>;
	onSave: () => Promise<void>;
	isSaving: boolean;
}

/** Creates a template, or updates `template` when one is given. */
export function useTemplateForm(
	onDone: () => void,
	{ template, initialValues }: UseTemplateFormOptions = {},
): UseTemplateFormReturn {
	const queryClient = useQueryClient();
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
			: { ...EMPTY_TEMPLATE_FORM, ...initialValues },
		resolver: templateFormResolver,
	});

	const onSave = form.handleSubmit(async (values) => {
		const verb = template ? 'update' : 'create';
		try {
			if (template) {
				const { alertType: _alertType, ...updatable } = values;
				await updateTemplate({ pathParams: { id: template.id }, data: updatable });
			} else {
				await createTemplate({ data: values });
			}
			await refreshTemplates(queryClient);
			toast.success(`Template "${values.name}" ${verb}d`);
			onDone();
		} catch (error) {
			toast.danger(`Failed to ${verb} template`, {
				description: templateErrorMessage(error),
				action: { label: 'Close' },
			});
		}
	});

	return { form, onSave, isSaving: isCreating || isUpdating };
}
