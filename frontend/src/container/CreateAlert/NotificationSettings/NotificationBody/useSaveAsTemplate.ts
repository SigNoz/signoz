import { useQueryClient } from 'react-query';
import { useForm, UseFormReturn } from 'react-hook-form';
import { toast } from '@signozhq/ui/toast';
import {
	invalidateListNotificationTemplates,
	useCreateNotificationTemplate,
} from 'api/generated/services/notificationtemplates';
import type { RuletypesAlertTypeDTO } from 'api/generated/services/sigNoz.schemas';
import {
	templateFormResolver,
	TemplateFormValues,
} from 'pages/AlertList/NotificationTemplates/components/TemplateForm/schema';
import { templateErrorMessage } from 'pages/AlertList/NotificationTemplates/utils';

interface UseSaveAsTemplateReturn {
	form: UseFormReturn<TemplateFormValues>;
	onSave: () => Promise<void>;
	isSaving: boolean;
}

/** Creates a template from the rule's message; the signal and body come from the rule. */
export function useSaveAsTemplate(
	body: string,
	alertType: RuletypesAlertTypeDTO,
	onDone: () => void,
): UseSaveAsTemplateReturn {
	const queryClient = useQueryClient();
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
			toast.success(`Template "${values.name}" created`);
			onDone();
		} catch (error) {
			toast.danger('Failed to create template', {
				description: templateErrorMessage(error),
				action: { label: 'Close' },
			});
		}
	});

	return { form, onSave, isSaving: isLoading };
}
