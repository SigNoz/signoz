import type { FieldErrors, Resolver } from 'react-hook-form';
import { z } from 'zod';

export const templateFormSchema = z.object({
	name: z.string().trim().min(1, 'Template name is required'),
	title: z.string(),
	body: z.string().trim().min(1, 'Template body is required'),
});

export type TemplateFormValues = z.infer<typeof templateFormSchema>;

export const EMPTY_TEMPLATE_FORM: TemplateFormValues = {
	name: '',
	title: '',
	body: '',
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
