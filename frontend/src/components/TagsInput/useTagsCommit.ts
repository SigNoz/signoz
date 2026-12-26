import { useCommitTypedText } from 'hooks/useCommitTypedText';

import { addTags } from './utils';

interface UseTagsCommitProps {
	value: string[];
	onChange: (tags: string[]) => void;
	separators: RegExp;
	validate?: (tag: string) => string | undefined;
	onValidationError?: (message: string) => void;
}

interface UseTagsCommitReturn {
	onSelectionChange: (values: string[]) => void;
	onBlur: () => void;
	wrapperProps: ReturnType<typeof useCommitTypedText>['wrapperProps'];
}

export function useTagsCommit({
	value,
	onChange,
	separators,
	validate,
	onValidationError,
}: UseTagsCommitProps): UseTagsCommitReturn {
	const commit = (kept: string[], added: string[]): void => {
		const { tags, error } = addTags(kept, added, separators, validate);
		onValidationError?.(error);

		const isSame =
			tags.length === value.length && tags.every((tag) => value.includes(tag));
		if (!isSame) {
			onChange(tags);
		}
	};

	const { discard, onBlur, wrapperProps } = useCommitTypedText({
		separators,
		commit: (text): void => commit(value, [text]),
	});

	return {
		onSelectionChange: (values): void => {
			discard();
			commit(
				values.filter((entry) => value.includes(entry)),
				values.filter((entry) => !value.includes(entry)),
			);
		},
		onBlur,
		wrapperProps,
	};
}
