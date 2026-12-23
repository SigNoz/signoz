import { useQueryClient } from 'react-query';
import { useForm, UseFormReturn } from 'react-hook-form';
import {
	invalidateListNotificationTemplates,
	useCreateNotificationTemplate,
} from 'api/generated/services/notificationtemplates';
import type { RuletypesAlertTypeDTO } from 'api/generated/services/sigNoz.schemas';
import { useNotifications } from 'hooks/useNotifications';
import {
	templateFormResolver,
	TemplateFormValues,
} from 'pages/AlertList/NotificationTemplates/components/TemplateForm/schema';
import { templateErrorMessage } from 'pages/AlertList/NotificationTemplates/utils';

interface UseSaveAsTemplateResult {
	form: UseFormReturn<TemplateFormValues>;
	onSave: () => Promise<void>;
	isSaving: boolean;
}

/** Creates a template from the rule's message; the signal and body come from the rule. */
export function useSaveAsTemplate(
	body: string,
	alertType: RuletypesAlertTypeDTO,
	onDone: () => void,
): UseSaveAsTemplateResult {
	const queryClient = useQueryClient();
	const { notifications } = useNotifications();
	const { mutateAsync, isLoading } = useCreateNotificationTemplate();

	const form = useForm<TemplateFormValues>({
		defaultValues: {
			name: '',
			description: '',
			body,
			alertType,
			isDefault: false,
		},
		resolver: templateFormResolver,
	});

	const onSave = form.handleSubmit(async (values) => {
		try {
			await mutateAsync({ data: values });
			await invalidateListNotificationTemplates(queryClient);
			notifications.success({
				message: 'Success',
				description: `Template "${values.name}" created`,
			});
			onDone();
		} catch (error) {
			notifications.error({
				message: 'Failed to create template',
				description: templateErrorMessage(error),
			});
		}
	});

	return { form, onSave, isSaving: isLoading };
}
