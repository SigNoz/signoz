import { QueryBuilderProps } from 'container/QueryBuilder/QueryBuilder.interfaces';
import { IBuilderQuery } from 'types/api/queryBuilder/queryBuilderData';

export type QueryProps = {
	index: number;
	isAvailableToDisable: boolean;
	query: IBuilderQuery;
	queryVariant?: 'static' | 'dropdown';
	isRawQuery?: boolean;
	showFunctions?: boolean;
	showSpanScopeSelector?: boolean;
	showOnlyWhereClause?: boolean;
	showTraceOperator?: boolean;
	hasTraceOperator?: boolean;
	signalSource?: string;
	isMultiQueryAllowed?: boolean;
} & Pick<
	QueryBuilderProps,
	'fieldsConfig' | 'allowedDataSources' | 'filterKeyContext'
>;
