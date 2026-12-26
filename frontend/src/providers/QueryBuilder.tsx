import {
	// eslint-disable-next-line no-restricted-imports
	createContext,
	PropsWithChildren,
	SetStateAction,
	useCallback,
	useEffect,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from 'react';
import { useAppPathname } from 'lib/router/useAppPathname';
import { QueryParams } from 'constants/query';
import {
	alphabet,
	baseAutoCompleteIdKeysOrder,
	formulasNames,
	initialClickHouseData,
	initialFormulaBuilderFormValues,
	initialQueriesMap,
	initialQueryAIWithType,
	initialQueryBuilderFormTraceOperatorValues,
	initialQueryBuilderFormValuesMap,
	initialQueryPromQLData,
	initialQueryState,
	initialSingleQueryMap,
	MAX_FORMULAS,
	MAX_QUERIES,
	PANEL_TYPES,
	TRACE_OPERATOR_QUERY_NAME,
} from 'constants/queryBuilder';
import ROUTES from 'constants/routes';
import {
	panelTypeDataSourceFormValuesMap,
	PartialPanelTypes,
} from 'lib/query/panelTypeDataSourceFormValuesMap';
import { useNormalizedCompositeQueryParam } from 'hooks/queryBuilder/useGetCompositeQueryParam';
import { useSafeNavigate } from 'hooks/useSafeNavigate';
import { useStableCallback } from 'hooks/useStableCallback';
import { createIdFromObjectFields } from 'lib/createIdFromObjectFields';
import { createNewBuilderItemName } from 'lib/newQueryBuilder/createNewBuilderItemName';
import { getOperatorsBySourceAndPanelType } from 'lib/newQueryBuilder/getOperatorsBySourceAndPanelType';
import {
	getBuilderBySlotKey,
	getBuilderSlotKeyForQueryType,
	isAIQueryType,
	replaceBuilderBySlotKey,
} from 'lib/query/builderSlot';
import { saveRecentQuery } from 'lib/recentQueries/saveRecentQuery';
import { cloneDeep, get, isEqual, set } from 'lodash-es';
import { BaseAutocompleteData } from 'types/api/queryBuilder/queryAutocompleteResponse';
// ** Types
import {
	IBuilderFormula,
	IBuilderQuery,
	IBuilderTraceOperator,
	IClickHouseQuery,
	IPromQLQuery,
	Query,
	QueryState,
} from 'types/api/queryBuilder/queryBuilderData';
import { EQueryType } from 'types/common/dashboard';
import {
	BuilderQuerySource,
	DataSource,
	IsDefaultQueryProps,
	QueryBuilderContextType,
	QueryBuilderData,
	ReduceOperators,
} from 'types/common/queryBuilder';
import { sanitizeOrderByForExplorer } from 'utils/sanitizeOrderBy';
import { v4 as uuid } from 'uuid';
import { getUnstableCurrentSearchParams } from 'utils/getUnstableCurrentSearchParams';
import { readPanelTypeFromUrl } from 'utils/readPanelTypeFromUrl';

import { QUERY_BUILDER_DEFAULTS } from './queryBuilderDefaults';
import {
	createQueryBuilderStore,
	type QueryBuilderStore,
} from './queryBuilderStore';

/**
 * Holds a store, so a keystroke re-renders the consumers of the fields it
 * changed instead of every one. Read it through `useQueryBuilder`.
 */
export const QueryBuilderContext = createContext(
	createQueryBuilderStore(QUERY_BUILDER_DEFAULTS),
);

interface QueryBuilderValueProviderProps {
	value: QueryBuilderContextType;
	store?: QueryBuilderStore;
}

export function QueryBuilderValueProvider({
	value,
	store: ownedStore,
	children,
}: PropsWithChildren<QueryBuilderValueProviderProps>): JSX.Element {
	const [store] = useState(() => ownedStore ?? createQueryBuilderStore(value));
	store.write(value);

	useLayoutEffect(() => store.notify(), [store, value]);

	return (
		<QueryBuilderContext.Provider value={store}>
			{children}
		</QueryBuilderContext.Provider>
	);
}

export function QueryBuilderProvider({
	children,
}: PropsWithChildren): JSX.Element {
	const pathname = useAppPathname();

	const currentPathnameRef = useRef<string | null>(pathname);

	// This is used to determine if the query was called from the handleRunQuery function - which means manual trigger from Stage and Run button
	const [calledFromHandleRunQuery, setCalledFromHandleRunQuery] =
		useState<boolean>(false);

	const normalizedCompositeQuery = useNormalizedCompositeQueryParam();
	const compositeQueryParam = normalizedCompositeQuery?.query ?? null;
	const { queryType: queryTypeParam, ...queryState } =
		compositeQueryParam || initialQueriesMap.metrics;

	const [initialDataSource, setInitialDataSource] = useState<DataSource | null>(
		null,
	);

	const panelTypeQueryParams = getUnstableCurrentSearchParams().get(
		QueryParams.panelTypes,
	) as PANEL_TYPES | null;

	const [panelType, setPanelType] = useState<PANEL_TYPES | null>(
		panelTypeQueryParams,
	);

	const [store] = useState(() =>
		createQueryBuilderStore(QUERY_BUILDER_DEFAULTS),
	);
	const [currentQuery, setCurrentQueryState] = useState<QueryState>(queryState);
	const setCurrentQuery = useCallback(
		(update: SetStateAction<QueryState>): void => {
			setCurrentQueryState(update);
			store.announceEdit();
		},
		[store],
	);
	const [supersetQuery, setSupersetQuery] = useState<QueryState>(queryState);
	const [lastUsedQuery, setLastUsedQuery] = useState<number | null>(0);
	const [stagedQuery, setStagedQuery] = useState<Query | null>(null);

	const [queryType, setQueryType] = useState<EQueryType>(queryTypeParam);
	const builderSlotKey = getBuilderSlotKeyForQueryType(queryType);

	const getElementWithActualOperator = useCallback(
		(
			queryData: IBuilderQuery,
			dataSource: DataSource,
			currentPanelType: PANEL_TYPES,
		): IBuilderQuery => {
			const initialOperators = getOperatorsBySourceAndPanelType({
				dataSource,
				panelType: currentPanelType,
			});

			const isCurrentOperatorAvailableInList = initialOperators
				.map((operator) => operator.value)
				.includes(queryData.aggregateOperator || '');

			if (!isCurrentOperatorAvailableInList) {
				return { ...queryData, aggregateOperator: initialOperators[0]?.value };
			}

			return queryData;
		},
		[],
	);

	const prepareQueryBuilderData = useCallback(
		(query: Query): Query => {
			const urlPanelType = readPanelTypeFromUrl(PANEL_TYPES.LIST);

			const isRawPanel =
				urlPanelType === PANEL_TYPES.LIST || urlPanelType === PANEL_TYPES.TRACE;

			const prepareBuilder = (source: QueryBuilderData): QueryBuilderData => {
				const builder: QueryBuilderData = {
					queryData:
						source.queryData?.map((item) => ({
							...initialQueryBuilderFormValuesMap[
								initialDataSource || DataSource.METRICS
							],
							...item,
						})) ?? [],
					queryFormulas:
						source.queryFormulas?.map((item) => ({
							...initialFormulaBuilderFormValues,
							...item,
						})) ?? [],
					queryTraceOperator:
						source.queryTraceOperator?.map((item) => ({
							...initialQueryBuilderFormTraceOperatorValues,
							...item,
						})) ?? [],
				};

				const setupedQueryData = builder.queryData.map((item) => {
					const currentElement: IBuilderQuery = {
						...item,
						groupBy: item.groupBy.map(({ id: _, ...item }) => ({
							...item,
							id: createIdFromObjectFields(item, baseAutoCompleteIdKeysOrder),
						})),
						aggregateAttribute: {
							...item.aggregateAttribute,
							id: createIdFromObjectFields(
								item.aggregateAttribute as BaseAutocompleteData,
								baseAutoCompleteIdKeysOrder,
							),
						} as BaseAutocompleteData,
					};

					// Explorer pages: sanitize stale orderBy before first query
					const isExplorer =
						(pathname === ROUTES.LOGS_EXPLORER ||
							pathname === ROUTES.TRACES_EXPLORER ||
							pathname === ROUTES.AI_OBSERVABILITY_EXPLORER) &&
						!isRawPanel;
					if (isExplorer) {
						const sanitizedOrderBy = sanitizeOrderByForExplorer(currentElement);
						return calledFromHandleRunQuery
							? currentElement
							: { ...currentElement, orderBy: sanitizedOrderBy };
					}

					return currentElement;
				});

				return { ...builder, queryData: setupedQueryData };
			};

			// Filled the first time AI is the active type, then kept so a tab switch can return to it.
			const aiBuilder =
				query.builder_ai_query ??
				(query.queryType === EQueryType.AI_QUERY_BUILDER
					? initialQueryAIWithType.builder_ai_query
					: undefined);

			const promql: IPromQLQuery[] =
				query.promql?.map((item) => ({
					...initialQueryPromQLData,
					...item,
				})) ?? [];

			const clickHouse: IClickHouseQuery[] =
				query.clickhouse_sql?.map((item) => ({
					...initialClickHouseData,
					...item,
				})) ?? [];

			const newQueryState: QueryState = {
				clickhouse_sql: clickHouse,
				promql,
				builder: prepareBuilder(query.builder),
				...(aiBuilder && { builder_ai_query: prepareBuilder(aiBuilder) }),
				id: query.id,
				unit: query.unit,
			};

			const nextQuery: Query = {
				...newQueryState,
				queryType: query.queryType,
			};

			return nextQuery;
		},
		[initialDataSource, pathname, calledFromHandleRunQuery],
	);

	const initQueryBuilderData = useCallback(
		(query: Query): void => {
			const { queryType: newQueryType, ...queryState } =
				prepareQueryBuilderData(query);

			const type = newQueryType || EQueryType.QUERY_BUILDER;

			const newQueryState: QueryState = {
				...queryState,
				id: queryState.id,
			};

			const nextQuery: Query = { ...newQueryState, queryType: type };

			setStagedQuery(nextQuery);
			setCurrentQuery(newQueryState);
			setQueryType(type);

			setCalledFromHandleRunQuery(false);
		},
		[prepareQueryBuilderData, setCurrentQuery],
	);

	const updateAllQueriesOperators = useCallback(
		(
			query: Query,
			panelType: PANEL_TYPES,
			dataSource: DataSource,
			signalSource?: BuilderQuerySource,
		): Query => {
			const slotKey = getBuilderSlotKeyForQueryType(query.queryType);
			const builder = getBuilderBySlotKey(query, slotKey);
			const queryData = builder.queryData?.map((item) =>
				getElementWithActualOperator(item, dataSource, panelType),
			);

			return replaceBuilderBySlotKey(query, slotKey, {
				...builder,
				queryData: queryData.map((item) => ({
					...item,
					source: signalSource,
				})),
			});
		},

		[getElementWithActualOperator],
	);

	const extractRelevantKeys = useCallback(
		(queryData: IBuilderQuery): IBuilderQuery => {
			const {
				dataSource,
				queryName,
				aggregateOperator,
				aggregateAttribute,
				timeAggregation,
				spaceAggregation,
				functions,
				filters,
				expression,
				disabled,
				stepInterval,
				having,
				groupBy,
				legend,
			} = queryData;

			return {
				dataSource,
				queryName,
				aggregateOperator,
				// remove id from aggregateAttribute
				aggregateAttribute: {
					...aggregateAttribute,
					id: '',
				} as BaseAutocompleteData,
				timeAggregation,
				spaceAggregation,
				functions,
				filters,
				expression,
				disabled,
				stepInterval,
				having,
				groupBy,
				legend,
				// set to default values
				orderBy: [],
				limit: null,
				reduceTo: ReduceOperators.AVG,
			};
		},
		[],
	);

	const isDefaultQuery = useCallback(
		({ currentQuery, sourcePage }: IsDefaultQueryProps): boolean => {
			// Get default query with updated operators
			const defaultQuery = updateAllQueriesOperators(
				initialQueriesMap[sourcePage],
				PANEL_TYPES.LIST,
				sourcePage,
			);

			// Early return if query types don't match
			if (currentQuery.queryType !== defaultQuery.queryType) {
				return false;
			}

			// Only compare builder queries
			if (currentQuery.queryType !== EQueryType.QUERY_BUILDER) {
				return false;
			}

			// If there is more than one query, then it is not a default query
			if (currentQuery.builder.queryData.length > 1) {
				return false;
			}

			const currentBuilderData = extractRelevantKeys(
				currentQuery.builder.queryData[0],
			);
			const defaultBuilderData = extractRelevantKeys(
				defaultQuery.builder.queryData[0],
			);

			return isEqual(currentBuilderData, defaultBuilderData);
		},
		[updateAllQueriesOperators, extractRelevantKeys],
	);
	const updateQueriesData = useCallback(
		<T extends keyof QueryBuilderData>(
			query: Query,
			type: T,
			updateCallback: (
				item: QueryBuilderData[T][number],
				index: number,
			) => QueryBuilderData[T][number],
		): Query => {
			const slotKey = getBuilderSlotKeyForQueryType(query.queryType);
			const builder = getBuilderBySlotKey(query, slotKey);
			const result = builder[type].map(updateCallback);

			return replaceBuilderBySlotKey(query, slotKey, {
				...builder,
				[type]: result,
			});
		},
		[],
	);

	const removeQueryBuilderEntityByIndex = useCallback(
		(type: keyof QueryBuilderData, index: number) => {
			setCurrentQuery((prevState) => {
				const currentArray: (
					| IBuilderQuery
					| IBuilderFormula
					| IBuilderTraceOperator
				)[] = getBuilderBySlotKey(prevState, builderSlotKey)[type];

				const filteredArray = currentArray.filter((_, i) => index !== i);

				return replaceBuilderBySlotKey(prevState, builderSlotKey, {
					...getBuilderBySlotKey(prevState, builderSlotKey),
					[type]: filteredArray,
				});
			});
			// eslint-disable-next-line sonarjs/no-identical-functions
			setSupersetQuery((prevState) => {
				const currentArray: (
					| IBuilderQuery
					| IBuilderFormula
					| IBuilderTraceOperator
				)[] = getBuilderBySlotKey(prevState, builderSlotKey)[type];

				const filteredArray = currentArray.filter((_, i) => index !== i);

				return replaceBuilderBySlotKey(prevState, builderSlotKey, {
					...getBuilderBySlotKey(prevState, builderSlotKey),
					[type]: filteredArray,
				});
			});
		},
		[builderSlotKey, setCurrentQuery],
	);

	const removeAllQueryBuilderEntities = useCallback(
		(type: keyof QueryBuilderData) => {
			setCurrentQuery((prevState) =>
				replaceBuilderBySlotKey(prevState, builderSlotKey, {
					...getBuilderBySlotKey(prevState, builderSlotKey),
					[type]: [],
				}),
			);
			setSupersetQuery((prevState) =>
				replaceBuilderBySlotKey(prevState, builderSlotKey, {
					...getBuilderBySlotKey(prevState, builderSlotKey),
					[type]: [],
				}),
			);
		},
		[builderSlotKey, setCurrentQuery, setSupersetQuery],
	);

	const removeQueryTypeItemByIndex = useCallback(
		(type: EQueryType.PROM | EQueryType.CLICKHOUSE, index: number) => {
			setCurrentQuery((prevState) => {
				const targetArray: (IPromQLQuery | IClickHouseQuery)[] = prevState[type];
				return {
					...prevState,
					[type]: targetArray.filter((_, i) => index !== i),
				};
			});
			// eslint-disable-next-line sonarjs/no-identical-functions
			setSupersetQuery((prevState) => {
				const targetArray: (IPromQLQuery | IClickHouseQuery)[] = prevState[type];
				return {
					...prevState,
					[type]: targetArray.filter((_, i) => index !== i),
				};
			});
		},
		[setCurrentQuery],
	);

	const createNewBuilderQuery = useCallback(
		(queries: IBuilderQuery[]): IBuilderQuery => {
			const existNames = queries.map((item) => item.queryName);
			// Hosts without a fixed data source (the panel editor) continue the
			// previous query's signal rather than resetting to metrics.
			const previous = queries[queries.length - 1];
			const initialBuilderQuery =
				initialQueryBuilderFormValuesMap[
					initialDataSource || previous?.dataSource || DataSource.METRICS
				];

			const newQuery: IBuilderQuery = {
				...initialBuilderQuery,
				source: previous?.source || '',
				builderQueryType: queries?.[0]?.builderQueryType,
				queryName: createNewBuilderItemName({ existNames, sourceNames: alphabet }),
				expression: createNewBuilderItemName({
					existNames,
					sourceNames: alphabet,
				}),
			};

			return newQuery;
		},
		[initialDataSource],
	);

	const cloneNewBuilderQuery = useCallback(
		(queries: IBuilderQuery[], query: IBuilderQuery): IBuilderQuery => {
			const existNames = queries.map((item) => item.queryName);
			const clonedQuery: IBuilderQuery = {
				...query,
				queryName: createNewBuilderItemName({ existNames, sourceNames: alphabet }),
				expression: createNewBuilderItemName({
					existNames,
					sourceNames: alphabet,
				}),
			};

			return clonedQuery;
		},
		[],
	);

	const createNewBuilderFormula = useCallback((formulas: IBuilderFormula[]) => {
		const existNames = formulas.map((item) => item.queryName);

		const newFormula: IBuilderFormula = {
			...initialFormulaBuilderFormValues,
			queryName: createNewBuilderItemName({
				existNames,
				sourceNames: formulasNames,
			}),
		};

		return newFormula;
	}, []);

	const createNewQueryTypeItem = useCallback(
		(
			itemArray: QueryState['clickhouse_sql'] | QueryState['promql'],
			type: EQueryType.CLICKHOUSE | EQueryType.PROM,
		): IPromQLQuery | IClickHouseQuery => {
			const existNames = itemArray.map((item) => item.name);

			const newItem: IPromQLQuery | IClickHouseQuery = {
				...initialSingleQueryMap[type],
				name: createNewBuilderItemName({
					existNames,
					sourceNames: alphabet,
				}),
			};

			return newItem;
		},
		[],
	);

	const addNewQueryItem = useCallback(
		(type: EQueryType.CLICKHOUSE | EQueryType.PROM) => {
			setCurrentQuery((prevState) => {
				if (prevState[type].length >= MAX_QUERIES) {
					return prevState;
				}

				const newQuery = createNewQueryTypeItem(prevState[type], type);

				return {
					...prevState,
					[type]: [...prevState[type], newQuery],
				};
			});
			// eslint-disable-next-line sonarjs/no-identical-functions
			setSupersetQuery((prevState) => {
				if (prevState[type].length >= MAX_QUERIES) {
					return prevState;
				}

				const newQuery = createNewQueryTypeItem(prevState[type], type);

				return {
					...prevState,
					[type]: [...prevState[type], newQuery],
				};
			});
		},
		[createNewQueryTypeItem, setCurrentQuery],
	);

	const addNewBuilderQuery = useCallback(() => {
		setCurrentQuery((prevState) => {
			if (
				getBuilderBySlotKey(prevState, builderSlotKey).queryData.length >=
				MAX_QUERIES
			) {
				return prevState;
			}

			const newQuery = createNewBuilderQuery(
				getBuilderBySlotKey(prevState, builderSlotKey).queryData,
			);

			return replaceBuilderBySlotKey(prevState, builderSlotKey, {
				...getBuilderBySlotKey(prevState, builderSlotKey),
				queryData: [
					...getBuilderBySlotKey(prevState, builderSlotKey).queryData,
					newQuery,
				],
			});
		});

		// eslint-disable-next-line sonarjs/no-identical-functions
		setSupersetQuery((prevState) => {
			if (
				getBuilderBySlotKey(prevState, builderSlotKey).queryData.length >=
				MAX_QUERIES
			) {
				return prevState;
			}

			const newQuery = createNewBuilderQuery(
				getBuilderBySlotKey(prevState, builderSlotKey).queryData,
			);

			return replaceBuilderBySlotKey(prevState, builderSlotKey, {
				...getBuilderBySlotKey(prevState, builderSlotKey),
				queryData: [
					...getBuilderBySlotKey(prevState, builderSlotKey).queryData,
					newQuery,
				],
			});
		});
	}, [builderSlotKey, createNewBuilderQuery, setCurrentQuery]);

	const cloneQuery = useCallback(
		(type: string, query: IBuilderQuery): void => {
			setCurrentQuery((prevState) => {
				if (
					getBuilderBySlotKey(prevState, builderSlotKey).queryData.length >=
					MAX_QUERIES
				) {
					return prevState;
				}

				const clonedQuery = cloneNewBuilderQuery(
					getBuilderBySlotKey(prevState, builderSlotKey).queryData,
					query,
				);

				return replaceBuilderBySlotKey(prevState, builderSlotKey, {
					...getBuilderBySlotKey(prevState, builderSlotKey),
					queryData: [
						...getBuilderBySlotKey(prevState, builderSlotKey).queryData,
						clonedQuery,
					],
				});
			});
			// eslint-disable-next-line sonarjs/no-identical-functions
			setSupersetQuery((prevState) => {
				if (
					getBuilderBySlotKey(prevState, builderSlotKey).queryData.length >=
					MAX_QUERIES
				) {
					return prevState;
				}

				const clonedQuery = cloneNewBuilderQuery(
					getBuilderBySlotKey(prevState, builderSlotKey).queryData,
					query,
				);

				return replaceBuilderBySlotKey(prevState, builderSlotKey, {
					...getBuilderBySlotKey(prevState, builderSlotKey),
					queryData: [
						...getBuilderBySlotKey(prevState, builderSlotKey).queryData,
						clonedQuery,
					],
				});
			});
		},
		[builderSlotKey, cloneNewBuilderQuery, setCurrentQuery],
	);

	const addNewFormula = useCallback(() => {
		setCurrentQuery((prevState) => {
			if (
				getBuilderBySlotKey(prevState, builderSlotKey).queryFormulas.length >=
				MAX_FORMULAS
			) {
				return prevState;
			}

			const newFormula = createNewBuilderFormula(
				getBuilderBySlotKey(prevState, builderSlotKey).queryFormulas,
			);

			return replaceBuilderBySlotKey(prevState, builderSlotKey, {
				...getBuilderBySlotKey(prevState, builderSlotKey),
				queryFormulas: [
					...getBuilderBySlotKey(prevState, builderSlotKey).queryFormulas,
					newFormula,
				],
			});
		});
		// eslint-disable-next-line sonarjs/no-identical-functions
		setSupersetQuery((prevState) => {
			if (
				getBuilderBySlotKey(prevState, builderSlotKey).queryFormulas.length >=
				MAX_FORMULAS
			) {
				return prevState;
			}

			const newFormula = createNewBuilderFormula(
				getBuilderBySlotKey(prevState, builderSlotKey).queryFormulas,
			);

			return replaceBuilderBySlotKey(prevState, builderSlotKey, {
				...getBuilderBySlotKey(prevState, builderSlotKey),
				queryFormulas: [
					...getBuilderBySlotKey(prevState, builderSlotKey).queryFormulas,
					newFormula,
				],
			});
		});
	}, [builderSlotKey, createNewBuilderFormula, setCurrentQuery]);

	const addTraceOperator = useCallback(
		(expression = '') => {
			const trimmed = (expression || '').trim();

			setCurrentQuery((prevState) => {
				const existing =
					getBuilderBySlotKey(prevState, builderSlotKey).queryTraceOperator?.[0] ||
					null;
				const updated: IBuilderTraceOperator = existing
					? { ...existing, expression: trimmed }
					: {
							...initialQueryBuilderFormTraceOperatorValues,
							queryName: TRACE_OPERATOR_QUERY_NAME,
							expression: trimmed,
						};

				return replaceBuilderBySlotKey(prevState, builderSlotKey, {
					...getBuilderBySlotKey(prevState, builderSlotKey),
					// enforce single trace operator and replace only expression
					queryTraceOperator: [updated],
				});
			});
			// eslint-disable-next-line sonarjs/no-identical-functions
			setSupersetQuery((prevState) => {
				const existing =
					getBuilderBySlotKey(prevState, builderSlotKey).queryTraceOperator?.[0] ||
					null;
				const updated: IBuilderTraceOperator = existing
					? { ...existing, expression: trimmed }
					: {
							...initialQueryBuilderFormTraceOperatorValues,
							queryName: TRACE_OPERATOR_QUERY_NAME,
							expression: trimmed,
						};

				return replaceBuilderBySlotKey(prevState, builderSlotKey, {
					...getBuilderBySlotKey(prevState, builderSlotKey),
					// enforce single trace operator and replace only expression
					queryTraceOperator: [updated],
				});
			});
		},
		[builderSlotKey, setCurrentQuery],
	);

	const removeTraceOperator = useCallback(() => {
		setCurrentQuery((prevState) =>
			replaceBuilderBySlotKey(prevState, builderSlotKey, {
				...getBuilderBySlotKey(prevState, builderSlotKey),
				queryTraceOperator: [],
			}),
		);
		// eslint-disable-next-line sonarjs/no-identical-functions
		setSupersetQuery((prevState) =>
			replaceBuilderBySlotKey(prevState, builderSlotKey, {
				...getBuilderBySlotKey(prevState, builderSlotKey),
				queryTraceOperator: [],
			}),
		);
	}, [builderSlotKey, setCurrentQuery]);

	const updateQueryBuilderData: <T>(
		arr: T[],
		index: number,
		newQueryItem: T,
	) => T[] = useCallback(
		(arr, index, newQueryItem) =>
			arr.map((item, idx) => (index === idx ? newQueryItem : item)),
		[],
	);

	const updateSuperSetQueryBuilderData = useCallback(
		(arr: IBuilderQuery[], index: number, newQueryItem: IBuilderQuery) =>
			arr.map((item, idx) => {
				if (index === idx) {
					if (!panelType) {
						return newQueryItem;
					}
					const queryItem = cloneDeep(item) as IBuilderQuery;
					const propsRequired =
						panelTypeDataSourceFormValuesMap[panelType as keyof PartialPanelTypes]?.[
							queryItem.dataSource
						].builder.queryData;

					// `dataSource` travels with the panel type's fields, but on a copy:
					// `propsRequired` is the list the map holds, and pushing onto it grew
					// that array by one entry on every call.
					if (propsRequired) {
						[...propsRequired, 'dataSource'].forEach((p) => {
							set(queryItem, p, get(newQueryItem, p));
						});
					}
					return queryItem;
				}

				return item;
			}),
		[panelType],
	);

	const handleSetQueryItemData = useCallback(
		(
			index: number,
			type: EQueryType.PROM | EQueryType.CLICKHOUSE,
			newQueryData: IPromQLQuery | IClickHouseQuery,
		) => {
			setCurrentQuery((prevState) => {
				const updatedQueryBuilderData = updateQueryBuilderData(
					prevState[type],
					index,
					newQueryData,
				);

				return {
					...prevState,
					[type]: updatedQueryBuilderData,
				};
			});
			// eslint-disable-next-line sonarjs/no-identical-functions
			setSupersetQuery((prevState) => {
				const updatedQueryBuilderData = updateQueryBuilderData(
					prevState[type],
					index,
					newQueryData,
				);

				return {
					...prevState,
					[type]: updatedQueryBuilderData,
				};
			});
		},
		[updateQueryBuilderData, setCurrentQuery],
	);

	const handleSetQueryData = useCallback(
		(index: number, newQueryData: IBuilderQuery): void => {
			setCurrentQuery((prevState) => {
				const updatedQueryBuilderData = updateQueryBuilderData(
					getBuilderBySlotKey(prevState, builderSlotKey).queryData,
					index,
					newQueryData,
				);

				return replaceBuilderBySlotKey(prevState, builderSlotKey, {
					...getBuilderBySlotKey(prevState, builderSlotKey),
					queryData: updatedQueryBuilderData,
				});
			});
			setSupersetQuery((prevState) => {
				const updatedQueryBuilderData = updateSuperSetQueryBuilderData(
					getBuilderBySlotKey(prevState, builderSlotKey).queryData,
					index,
					newQueryData,
				);

				return replaceBuilderBySlotKey(prevState, builderSlotKey, {
					...getBuilderBySlotKey(prevState, builderSlotKey),
					queryData: updatedQueryBuilderData,
				});
			});
		},
		[
			builderSlotKey,
			updateQueryBuilderData,
			updateSuperSetQueryBuilderData,
			setCurrentQuery,
		],
	);

	const handleSetTraceOperatorData = useCallback(
		(index: number, traceOperatorData: IBuilderTraceOperator): void => {
			setCurrentQuery((prevState) => {
				const updatedTraceOperatorBuilderData = updateQueryBuilderData(
					getBuilderBySlotKey(prevState, builderSlotKey).queryTraceOperator,
					index,
					traceOperatorData,
				);

				return replaceBuilderBySlotKey(prevState, builderSlotKey, {
					...getBuilderBySlotKey(prevState, builderSlotKey),
					queryTraceOperator: updatedTraceOperatorBuilderData,
				});
			});
			// eslint-disable-next-line sonarjs/no-identical-functions
			setSupersetQuery((prevState) => {
				const updatedTraceOperatorBuilderData = updateQueryBuilderData(
					getBuilderBySlotKey(prevState, builderSlotKey).queryTraceOperator,
					index,
					traceOperatorData,
				);

				return replaceBuilderBySlotKey(prevState, builderSlotKey, {
					...getBuilderBySlotKey(prevState, builderSlotKey),
					queryTraceOperator: updatedTraceOperatorBuilderData,
				});
			});
		},
		[builderSlotKey, updateQueryBuilderData, setCurrentQuery],
	);

	const handleSetFormulaData = useCallback(
		(index: number, formulaData: IBuilderFormula): void => {
			setCurrentQuery((prevState) => {
				const updatedFormulasBuilderData = updateQueryBuilderData(
					getBuilderBySlotKey(prevState, builderSlotKey).queryFormulas,
					index,
					formulaData,
				);

				return replaceBuilderBySlotKey(prevState, builderSlotKey, {
					...getBuilderBySlotKey(prevState, builderSlotKey),
					queryFormulas: updatedFormulasBuilderData,
				});
			});
			// eslint-disable-next-line sonarjs/no-identical-functions
			setSupersetQuery((prevState) => {
				const updatedFormulasBuilderData = updateQueryBuilderData(
					getBuilderBySlotKey(prevState, builderSlotKey).queryFormulas,
					index,
					formulaData,
				);

				return replaceBuilderBySlotKey(prevState, builderSlotKey, {
					...getBuilderBySlotKey(prevState, builderSlotKey),
					queryFormulas: updatedFormulasBuilderData,
				});
			});
		},
		[builderSlotKey, updateQueryBuilderData, setCurrentQuery],
	);

	const { safeNavigate } = useSafeNavigate({
		preventSameUrlNavigation: false,
	});

	const redirectWithQueryBuilderData = useCallback(
		(
			query: Partial<Query>,
			searchParams?: Record<string, unknown>,
			redirectingUrl?: (typeof ROUTES)[keyof typeof ROUTES],
			shouldNotStringify?: boolean,
			navigateOptions?: { newTab?: boolean; replace?: boolean },
		) => {
			const queryType =
				!query.queryType || !Object.values(EQueryType).includes(query.queryType)
					? EQueryType.QUERY_BUILDER
					: query.queryType;

			const builder =
				!query.builder || query.builder.queryData?.length === 0
					? initialQueryState.builder
					: query.builder;

			const promql =
				!query.promql || query.promql.length === 0
					? initialQueryState.promql
					: query.promql;

			const clickhouseSql =
				!query.clickhouse_sql || query.clickhouse_sql.length === 0
					? initialQueryState.clickhouse_sql
					: query.clickhouse_sql;

			const currentGeneratedQuery: Query = {
				queryType,
				builder,
				...(query.builder_ai_query && {
					builder_ai_query: query.builder_ai_query,
				}),
				promql,
				clickhouse_sql: clickhouseSql,
				id: uuid(),
				unit: query.unit || initialQueryState.unit,
			};

			const urlQuery = getUnstableCurrentSearchParams();
			const pagination = urlQuery.get(QueryParams.pagination);

			if (pagination) {
				const parsedPagination = JSON.parse(pagination);

				urlQuery.set(
					QueryParams.pagination,
					JSON.stringify({
						limit: parsedPagination.limit,
						offset: 0,
					}),
				);
			}

			urlQuery.set(
				QueryParams.compositeQuery,
				encodeURIComponent(JSON.stringify(currentGeneratedQuery)),
			);

			if (searchParams) {
				Object.keys(searchParams).forEach((param) => {
					if (searchParams[param] === null) {
						urlQuery.delete(param);
						return;
					}
					urlQuery.set(
						param,
						shouldNotStringify
							? (searchParams[param] as string)
							: JSON.stringify(searchParams[param]),
					);
				});
			}
			// Remove Hidden Filters from URL query parameters on query change
			urlQuery.delete(QueryParams.activeLogId);

			const generatedUrl = redirectingUrl
				? `${redirectingUrl}?${urlQuery}`
				: `${pathname}?${urlQuery}`;

			safeNavigate(generatedUrl, navigateOptions);
		},
		[pathname, safeNavigate],
	);

	const handleSetConfig = useCallback(
		(newPanelType: PANEL_TYPES, dataSource: DataSource | null) => {
			setPanelType(newPanelType);
			setInitialDataSource(dataSource);
		},
		[],
	);

	const handleRunQuery = useStableCallback((): void => {
		const isExplorer =
			pathname === ROUTES.LOGS_EXPLORER ||
			pathname === ROUTES.TRACES_EXPLORER ||
			pathname === ROUTES.AI_OBSERVABILITY_EXPLORER;
		if (isExplorer) {
			setCalledFromHandleRunQuery(true);
		}
		saveRecentQuery({ ...currentQuery, queryType });

		const builder = getBuilderBySlotKey(currentQuery, builderSlotKey);
		const currentQueryData = replaceBuilderBySlotKey(
			currentQuery,
			builderSlotKey,
			{
				...builder,
				queryData: builder.queryData.map((item) => ({
					...item,
					filter: {
						...item.filter,
						expression:
							item.filter?.expression.trim() === ''
								? ''
								: (item.filter?.expression ?? ''),
					},
					filters: {
						items: [],
						op: 'AND',
					},
					stepInterval: item.stepInterval ?? null,
				})),
			},
		);

		redirectWithQueryBuilderData({ ...currentQueryData, queryType });
	});

	useEffect(() => {
		if (pathname !== currentPathnameRef.current) {
			currentPathnameRef.current = pathname;

			setStagedQuery(null);
			// reset the last used query to 0 when navigating away from the page
			setLastUsedQuery(0);
			setCalledFromHandleRunQuery(false);
			// Pages without an AI compositeQuery must not suggest from the AI field endpoints.
			setQueryType((prev) =>
				isAIQueryType(prev) ? EQueryType.QUERY_BUILDER : prev,
			);
		}
	}, [pathname]);

	// Separate useEffect to handle initQueryBuilderData after pathname changes
	useEffect(() => {
		if (!compositeQueryParam) {
			return;
		}

		// Only run initQueryBuilderData if we're not in the middle of a pathname change
		if (pathname === currentPathnameRef.current) {
			if (stagedQuery && stagedQuery.id === compositeQueryParam.id) {
				return;
			}

			if (normalizedCompositeQuery?.changed) {
				const urlQuery = getUnstableCurrentSearchParams();
				urlQuery.set(
					QueryParams.compositeQuery,
					encodeURIComponent(JSON.stringify(compositeQueryParam)),
				);
				safeNavigate(`${pathname}?${urlQuery}`, { replace: true });
				return;
			}

			initQueryBuilderData(compositeQueryParam);
		}
	}, [
		initQueryBuilderData,
		safeNavigate,
		normalizedCompositeQuery,
		compositeQueryParam,
		stagedQuery,
		pathname,
	]);

	const resetQuery = useCallback(
		(newCurrentQuery?: QueryState): void => {
			setStagedQuery(null);

			if (newCurrentQuery) {
				setCurrentQuery(newCurrentQuery);
				setSupersetQuery(newCurrentQuery);
			}
		},
		[setCurrentQuery],
	);

	const handleOnUnitsChange = useCallback(
		(unit: string) => {
			setCurrentQuery((prevState) => ({
				...prevState,
				unit,
			}));
			setSupersetQuery((prevState) => ({
				...prevState,
				unit,
			}));
		},
		[setCurrentQuery, setSupersetQuery],
	);

	const query: Query = useMemo(
		() => ({
			...currentQuery,
			queryType,
		}),
		[currentQuery, queryType],
	);

	const superQuery: Query = useMemo(
		() => ({
			...supersetQuery,
			queryType,
		}),
		[supersetQuery, queryType],
	);

	const isEnabledQuery = useMemo(
		() => !!stagedQuery && !!panelType,
		[stagedQuery, panelType],
	);

	const contextValues: QueryBuilderContextType = useMemo(
		() => ({
			currentQuery: query,
			supersetQuery: superQuery,
			lastUsedQuery,
			setLastUsedQuery,
			setSupersetQuery,
			stagedQuery,
			initialDataSource,
			panelType,
			isEnabledQuery,
			handleSetQueryData,
			handleSetTraceOperatorData,
			handleSetFormulaData,
			handleSetQueryItemData,
			handleSetConfig,
			removeQueryBuilderEntityByIndex,
			removeQueryTypeItemByIndex,
			removeAllQueryBuilderEntities,
			cloneQuery,
			addNewBuilderQuery,
			addNewFormula,
			addTraceOperator,
			removeTraceOperator,
			addNewQueryItem,
			redirectWithQueryBuilderData,
			handleRunQuery,
			resetQuery,
			updateAllQueriesOperators,
			isDefaultQuery,
			updateQueriesData,
			initQueryBuilderData,
			handleOnUnitsChange,
		}),
		[
			query,
			superQuery,
			lastUsedQuery,
			stagedQuery,
			initialDataSource,
			panelType,
			isEnabledQuery,
			handleSetQueryData,
			handleSetTraceOperatorData,
			handleSetFormulaData,
			handleSetQueryItemData,
			handleSetConfig,
			removeQueryBuilderEntityByIndex,
			removeQueryTypeItemByIndex,
			removeAllQueryBuilderEntities,
			cloneQuery,
			addNewBuilderQuery,
			addNewFormula,
			addTraceOperator,
			removeTraceOperator,
			addNewQueryItem,
			redirectWithQueryBuilderData,
			handleRunQuery,
			resetQuery,
			updateAllQueriesOperators,
			isDefaultQuery,
			updateQueriesData,
			initQueryBuilderData,
			handleOnUnitsChange,
		],
	);

	return (
		<QueryBuilderValueProvider value={contextValues} store={store}>
			{children}
		</QueryBuilderValueProvider>
	);
}
