import { isEmpty } from 'lodash-es';

import type {
	MultiOptionRows,
	OptionData,
	OptionRows,
	OptionSection,
} from './types';
import {
	ALL_SELECTED_VALUE,
	filterOptionsBySearch,
	prioritizeOrAddOptionForMultiSelect,
	prioritizeOrAddOptionForSingleSelect,
	uniqueOptions,
} from './utils';

const ALL_ROW: OptionData = {
	label: 'ALL',
	value: ALL_SELECTED_VALUE,
	type: 'defined',
};

/** The options that can be picked: a section stands for the ones in it. */
export const getSelectableOptions = (options: OptionData[]): OptionData[] =>
	options.flatMap((option) => option.options ?? [option]);

export const getSelectableValues = (options: OptionData[]): string[] =>
	getSelectableOptions(options).flatMap(({ value }) => (value ? [value] : []));

const hasLabel = (options: OptionData[], label: string): boolean =>
	getSelectableOptions(options).some(
		(option) => option.label.toLowerCase() === label.toLowerCase(),
	);

const splitOptions = (
	options: OptionData[],
): Pick<OptionRows, 'topOptions' | 'sections'> => {
	const topOptions: OptionData[] = [];
	const sections: OptionSection[] = [];

	options.forEach((option) => {
		if (!option.options) {
			topOptions.push(option);
		} else if (option.options.length > 0) {
			sections.push({ label: option.label, options: option.options });
		}
	});

	return { topOptions, sections };
};

const isRegex = (text: string): boolean =>
	text.startsWith('.*') && text.endsWith('.*');

const customRow = (searchText: string): OptionData => ({
	label: searchText,
	value: searchText,
	type: 'custom',
});

const regexRow = (searchText: string): OptionData => ({
	label: `.*${searchText}.*`,
	value: `.*${searchText}.*`,
	type: 'regex',
});

interface GetSingleRowsArgs {
	options: OptionData[];
	value: string | undefined;
	searchText: string;
}

export const getSingleRows = ({
	options,
	value,
	searchText,
}: GetSingleRowsArgs): OptionRows => {
	const matching = filterOptionsBySearch(options, searchText);
	const listed = value
		? filterOptionsBySearch(
				prioritizeOrAddOptionForSingleSelect(matching, value),
				searchText,
			)
		: matching;
	const { topOptions, sections } = splitOptions(listed);

	if (searchText && !hasLabel(listed, searchText)) {
		topOptions.unshift(customRow(searchText));
	}

	return {
		topOptions,
		sections,
		flatOptions: [
			...topOptions,
			...sections.flatMap((section) => section.options),
		],
	};
};

interface GetMultiRowsArgs {
	options: OptionData[];
	selectedValues: string[];
	searchText: string;
	isAllSelected: boolean;
	enableAllSelection: boolean;
	preserveOptionOrder: boolean;
	enableRegexOption: boolean;
}

export const getMultiRows = ({
	options,
	selectedValues,
	searchText,
	isAllSelected,
	enableAllSelection,
	preserveOptionOrder,
	enableRegexOption,
}: GetMultiRowsArgs): MultiOptionRows => {
	const matching = filterOptionsBySearch(options, searchText);
	// When ALL is selected and the options contain sections (groups),
	// skip prioritization so section headers (e.g. "Related values" /
	// "All values") remain visible instead of being collapsed away by
	// every option getting hoisted to the top. For flat option lists we
	// still prioritize so selected/synthesized values stay rendered.
	const keepsSections =
		isAllSelected && matching.some((option) => option.options !== undefined);
	const listed =
		selectedValues.length > 0 &&
		isEmpty(searchText) &&
		!preserveOptionOrder &&
		!keepsSections
			? prioritizeOrAddOptionForMultiSelect(matching, selectedValues)
			: matching;
	const { topOptions, sections } = splitOptions(listed);

	const typedRows: OptionData[] = [];
	if (searchText && enableRegexOption && !isRegex(searchText)) {
		typedRows.push(regexRow(searchText));
	}
	if (searchText && !hasLabel(listed, searchText)) {
		typedRows.push(customRow(searchText));
	}

	const rows = uniqueOptions([...typedRows, ...topOptions]);
	const listedValues = getSelectableValues(listed);
	const hasAllRow = enableAllSelection && !searchText;

	return {
		hasAllRow,
		isEveryRowSelected:
			listedValues.length > 0 &&
			listedValues.every((value) => selectedValues.includes(value)),
		topOptions: rows,
		sections,
		flatOptions: [
			...(hasAllRow ? [ALL_ROW] : []),
			...rows,
			...sections.flatMap((section) => section.options),
		],
	};
};

/** The row to highlight for what was typed: an exact match, else the typed value. */
export const getTypedRowIndex = (
	{ flatOptions }: OptionRows,
	searchText: string,
): number => {
	const typed = searchText.toLowerCase();
	const exact = flatOptions.findIndex(
		({ label, value }) =>
			label.toLowerCase() === typed || value?.toLowerCase() === typed,
	);

	return Math.max(exact, 0);
};

/** Steps through the rows, wrapping at both ends. */
export const stepIndex = (
	index: number,
	step: 1 | -1,
	rowCount: number,
): number => {
	if (rowCount === 0) {
		return -1;
	}
	return (Math.max(index, 0) + step + rowCount) % rowCount;
};
