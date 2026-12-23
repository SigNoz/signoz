import { get, useFormState } from 'react-hook-form';

export interface CollapseSectionErrors {
	hasErrors: boolean;
	errorMessages: string[];
}

/** An error node is a leaf with a `message`, or an object or array of nodes. */
function collectMessages(node: unknown): string[] {
	if (!node || typeof node !== 'object') {
		return [];
	}
	if ('message' in node && typeof node.message === 'string') {
		return node.message ? [node.message] : [];
	}
	return Object.values(node).flatMap(collectMessages);
}

/**
 * Detects validation errors in a form section. Needs a `FormProvider` above it.
 * @param fieldNames - Dotted names of the fields in the section, a parent name covers its children
 */
export function useCollapseSectionErrors(
	fieldNames: string[],
): CollapseSectionErrors {
	// Not memoized: react-hook-form can change `errors` without a new reference.
	const { errors } = useFormState();
	const errorMessages = fieldNames.flatMap((name) =>
		collectMessages(get(errors, name)),
	);

	return { hasErrors: errorMessages.length > 0, errorMessages };
}
