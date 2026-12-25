import { useCallback, useMemo } from 'react';
import { union, uniq } from 'lodash-es';

import { getSelectableOptions, getSelectableValues } from '../optionRows';
import type { CustomMultiSelectProps, OptionData } from '../types';
import { ALL_SELECTED_VALUE } from '../utils';

interface UseMultiSelectValuesArgs {
	options: OptionData[];
	value: CustomMultiSelectProps['value'];
	onChange: CustomMultiSelectProps['onChange'];
	enableAllSelection: boolean;
}

interface UseMultiSelectValuesReturn {
	selectedValues: string[];
	/** ALL stands for the selection: every value is selected, or the caller says so. */
	isAllSelected: boolean;
	commit: (values: string[]) => void;
	add: (values: string[]) => void;
	remove: (values: string[]) => void;
	toggle: (option: OptionData) => void;
	/** Selects one value alone, or everything when it already is. */
	selectOnly: (option: OptionData) => void;
	toggleAll: () => void;
}

export function useMultiSelectValues({
	options,
	value,
	onChange,
	enableAllSelection,
}: UseMultiSelectValuesArgs): UseMultiSelectValuesReturn {
	const isAllValue = value === ALL_SELECTED_VALUE;
	const optionValues = useMemo(() => getSelectableValues(options), [options]);

	const selectedValues = useMemo((): string[] => {
		if (isAllValue) {
			return optionValues;
		}
		if (Array.isArray(value)) {
			return value;
		}
		return value ? [value] : [];
	}, [isAllValue, optionValues, value]);

	const availableValues = useMemo(
		() => union(selectedValues, optionValues),
		[selectedValues, optionValues],
	);

	const isAllSelected =
		isAllValue ||
		(enableAllSelection &&
			availableValues.length > 0 &&
			availableValues.every((available) => selectedValues.includes(available)));

	const commit = useCallback(
		(values: string[]): void => {
			const selectable = getSelectableOptions(options);
			onChange?.(
				values,
				values.map(
					(selected) =>
						selectable.find((option) => option.value === selected) ?? {
							label: selected,
							value: selected,
						},
				),
			);
		},
		[options, onChange],
	);

	const add = useCallback(
		(values: string[]): void => {
			const next = uniq([...selectedValues, ...values]);
			if (next.length > selectedValues.length) {
				commit(next);
			}
		},
		[selectedValues, commit],
	);

	const remove = useCallback(
		(values: string[]): void =>
			commit(selectedValues.filter((selected) => !values.includes(selected))),
		[selectedValues, commit],
	);

	const toggle = useCallback(
		({ value: toggled, disabled }: OptionData): void => {
			if (!toggled || disabled) {
				return;
			}
			if (selectedValues.includes(toggled)) {
				remove([toggled]);
			} else {
				add([toggled]);
			}
		},
		[selectedValues, add, remove],
	);

	const toggleAll = useCallback(
		(): void => commit(isAllSelected ? [] : availableValues),
		[isAllSelected, availableValues, commit],
	);

	const selectOnly = useCallback(
		({ value: only, disabled }: OptionData): void => {
			if (!only || disabled) {
				return;
			}
			if (selectedValues.length === 1 && selectedValues[0] === only) {
				toggleAll();
			} else {
				commit([only]);
			}
		},
		[selectedValues, commit, toggleAll],
	);

	return {
		selectedValues,
		isAllSelected,
		commit,
		add,
		remove,
		toggle,
		selectOnly,
		toggleAll,
	};
}
