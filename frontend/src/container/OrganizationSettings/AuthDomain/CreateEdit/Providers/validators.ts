const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type TextValidator = (value: string | undefined) => true | string;

export const isEmail = (value: string): boolean => EMAIL_REGEX.test(value);

export const required =
	(message: string): TextValidator =>
	(value) =>
		!!value || message;

/** Unlike `required`, also rejects a value of only whitespace. */
export const requiredText =
	(message: string): TextValidator =>
	(value) =>
		!!value?.trim() || message;

export const validateAdminEmail: TextValidator = (value) => {
	if (!value) {
		return 'Admin email is required';
	}
	return isEmail(value) || 'Please enter a valid email';
};

export const validateEmail = (value: string): string | undefined =>
	isEmail(value) ? undefined : `"${value}" is not a valid email`;
