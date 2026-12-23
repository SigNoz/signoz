function isEmptyValue(value: unknown): boolean {
	return (
		value === undefined ||
		value === null ||
		value === '' ||
		(Array.isArray(value) && value.length === 0)
	);
}

export function getRequiredError(
	value: unknown,
	label: string,
): string | undefined {
	return isEmptyValue(value) ? `Please enter ${label}` : undefined;
}
