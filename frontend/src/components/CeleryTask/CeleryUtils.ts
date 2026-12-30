import { QueryParams } from 'constants/query';
import type { AppLocation, NavigateFn } from 'lib/router/types';
import getRenderer from 'lib/uPlotLib/utils/getRenderer';
import { Widgets } from 'types/api/widgets/widget';
import { DataTypes } from 'types/api/queryBuilder/queryAutocompleteResponse';
import { TagFilterItem } from 'types/api/queryBuilder/queryBuilderData';
import { v4 as uuidv4 } from 'uuid';
import { buildUrl, readUrl } from 'lib/urlParams/url';

export function getValuesFromQueryParams(
	queryParams: QueryParams,
	urlQuery: URLSearchParams,
): string[] {
	const value = urlQuery.get(queryParams);
	return value ? value.split(',') : [];
}

export function setQueryParamsFromOptions(
	value: string[],
	urlQuery: URLSearchParams,
	navigate: NavigateFn,
	location: AppLocation,
	queryParams: QueryParams,
): void {
	urlQuery.set(queryParams, value.join(','));
	const generatedUrl = buildUrl(location.pathname, {
		query: urlQuery,
		fragment: readUrl(location).fragment,
	});
	navigate(generatedUrl, { replace: true });
}

export function getFiltersFromQueryParams(
	queryParams: QueryParams,
	urlQuery: URLSearchParams,
	key: string,
): TagFilterItem[] {
	const value = urlQuery.get(queryParams);
	const filters = value ? value.split(',') : [];
	return filters.map((value) => ({
		id: uuidv4(),
		key: {
			key,
			dataType: DataTypes.String,
			type: 'tag',
			id: `${key}--string--tag--false`,
		},
		op: '=',
		value: value.toString(),
	}));
}

export function applyCeleryFilterOnWidgetData(
	filters: TagFilterItem[],
	widgetData: Widgets,
): Widgets {
	return {
		...widgetData,
		query: {
			...widgetData.query,
			builder: {
				...widgetData.query.builder,
				queryData: widgetData.query.builder.queryData.map((queryItem, index) =>
					index === 0
						? {
								...queryItem,
								filters: {
									...queryItem.filters,
									items: [...(queryItem.filters?.items || []), ...filters],
									op: queryItem.filters?.op || 'AND',
								},
							}
						: queryItem,
				),
			},
		},
	};
}

export const paths = (
	u: any,
	seriesIdx: number,
	idx0: number,
	idx1: number,
	extendGap: boolean,
	buildClip: boolean,
): uPlot.Series.PathBuilder => {
	const s = u.series[seriesIdx];
	const style = s.drawStyle;
	const interp = s.lineInterpolation;

	const renderer = getRenderer(style, interp);

	return renderer(u, seriesIdx, idx0, idx1, extendGap, buildClip);
};

export const createFiltersFromData = (
	data: Record<string, any>,
): Array<{
	id: string;
	key: {
		key: string;
		dataType: DataTypes;
		type: string;

		id: string;
	};
	op: string;
	value: string;
}> => {
	const excludeKeys = ['A', 'A_without_unit'];

	return (
		Object.entries(data)
			.filter(([key]) => !excludeKeys.includes(key))
			// eslint-disable-next-line sonarjs/no-identical-functions
			.map(([key, value]) => ({
				id: uuidv4(),
				key: {
					key,
					dataType: DataTypes.String,
					type: 'tag',
					id: `${key}--string--tag--false`,
				},
				op: '=',
				value: value.toString(),
			}))
	);
};
