import type { FieldErrors, Resolver } from 'react-hook-form';
import { RuletypesAlertTypeDTO } from 'api/generated/services/sigNoz.schemas';
import { z } from 'zod';

export const templateFormSchema = z.object({
	name: z.string().trim().min(1, 'Template name is required'),
	description: z.string().trim(),
	body: z.string().trim().min(1, 'Template body is required'),
	alertType: z.nativeEnum(RuletypesAlertTypeDTO),
	isDefault: z.boolean(),
});

export type TemplateFormValues = z.infer<typeof templateFormSchema>;

export const EMPTY_TEMPLATE_FORM: TemplateFormValues = {
	name: '',
	description: '',
	body: '',
	alertType: RuletypesAlertTypeDTO.METRIC_BASED_ALERT,
	isDefault: false,
};

export const templateFormResolver: Resolver<TemplateFormValues> = async (
	values,
) => {
	const result = templateFormSchema.safeParse(values);
	if (result.success) {
		return { values: result.data, errors: {} };
	}

	const errors: FieldErrors<TemplateFormValues> = {};
	result.error.issues.forEach((issue) => {
		const field = issue.path[0] as keyof TemplateFormValues;
		if (!errors[field]) {
			errors[field] = { type: 'validation', message: issue.message };
		}
	});
	return { values: {}, errors };
};
