import type {
	ContextSettingDTO,
	DataViewDTO,
	DataViewDTOSelectionsAnyOfItem,
	FieldRefDTO,
	NamedValueDTO,
} from '@signozhq/noz-client';
import { isNil } from 'lodash-es';

import {
	KEY_PATTERN,
	MAX_FILTER_TEXT,
	MAX_KEY_TEXT,
	MAX_NAME_TEXT,
	MAX_SAVED_VIEW_ID,
	MAX_SETTING_TEXT,
	MAX_SETTINGS,
	MAX_VALUE_LIST,
	MAX_VARIABLE_TEXT,
	MAX_VARIABLES,
} from '../constants';

/** A copy of `value` without its `null` and `undefined` fields. */
export function compact<T extends object>(value: T): T {
	const result = { ...value };
	for (const key in result) {
		if (isNil(result[key])) {
			delete result[key];
		}
	}
	return result;
}

/** `uniqBy`, but the last item per key wins; it keeps the first one's position. */
export function uniqByLast<T>(items: T[], keyOf: (item: T) => string): T[] {
	return [...new Map(items.map((item) => [keyOf(item), item])).values()];
}

export function isValidKey(key: string): boolean {
	return key.length <= MAX_KEY_TEXT && KEY_PATTERN.test(key);
}

/** Backend limits count code points; `.length` counts UTF-16 units, never fewer. */
function fitsText(text: string, maxText: number): boolean {
	return text.length <= maxText || Array.from(text).length <= maxText;
}

function clipText(text: string, maxText: number): string {
	return text.length <= maxText
		? text
		: Array.from(text).slice(0, maxText).join('');
}

function isValidName(name: string): boolean {
	return name.length > 0 && fitsText(name, MAX_NAME_TEXT);
}

type Scalar = string | number | boolean;

function clipScalar(item: Scalar, maxText: number): Scalar {
	return typeof item === 'string' ? clipText(item, maxText) : item;
}

function clipValue(
	value: Scalar | Scalar[] | null,
	maxText: number,
): Scalar | Scalar[] | null {
	if (Array.isArray(value)) {
		return value
			.slice(0, MAX_VALUE_LIST)
			.map((item) => clipScalar(item, maxText));
	}
	return value === null ? null : clipScalar(value, maxText);
}

/** Drops entries the backend would reject by name, then clips values and count. */
export function cleanNamedValues(
	values: NamedValueDTO[],
	maxCount = MAX_VARIABLES,
	maxText = MAX_VARIABLE_TEXT,
): NamedValueDTO[] {
	return uniqByLast(
		values.filter(({ name }) => isValidName(name)),
		(v) => v.name,
	)
		.slice(0, maxCount)
		.map(({ name, value }) => ({ name, value: clipValue(value, maxText) }));
}

export function cleanSettings(
	settings: ContextSettingDTO[],
): ContextSettingDTO[] {
	return uniqByLast(
		settings.filter(({ name }) => isValidKey(name)),
		(s) => s.name,
	)
		.slice(0, MAX_SETTINGS)
		.map(({ name, value }) => ({
			name,
			value: clipValue(value, MAX_SETTING_TEXT),
		}));
}

function cleanFields(
	fields: FieldRefDTO[] | null | undefined,
): FieldRefDTO[] | undefined {
	const kept = fields?.filter(({ name }) => isValidName(name));
	return kept?.length ? kept : undefined;
}

function cleanSelection(
	selection: DataViewDTOSelectionsAnyOfItem,
): DataViewDTOSelectionsAnyOfItem | null {
	if (selection.kind === 'series_point' && selection.series) {
		return { ...selection, series: cleanNamedValues(selection.series) };
	}
	if (selection.kind === 'table_row') {
		const keys = cleanNamedValues(selection.keys);
		return keys.length ? { ...selection, keys } : null;
	}
	return selection;
}

/** A filter too long to send is left out, never cut into a different filter. */
export function cleanViewFields(view: DataViewDTO): DataViewDTO {
	const {
		filter,
		groupBy,
		sort,
		savedView,
		visibleFields,
		settings,
		selections,
	} = view;
	const keptSettings = settings?.length ? cleanSettings(settings) : [];
	const keptSelections = selections
		?.map(cleanSelection)
		.filter((selection) => selection !== null);
	const keptSort = sort?.filter(({ field }) => isValidName(field.name));
	return compact({
		...view,
		filter:
			filter && fitsText(filter.expression, MAX_FILTER_TEXT) ? filter : undefined,
		groupBy: cleanFields(groupBy),
		sort: keptSort?.length ? keptSort : undefined,
		savedView:
			savedView?.id && fitsText(savedView.id, MAX_SAVED_VIEW_ID)
				? savedView
				: undefined,
		visibleFields: cleanFields(visibleFields),
		settings: keptSettings.length ? keptSettings : undefined,
		selections: keptSelections?.length ? keptSelections : undefined,
	});
}
