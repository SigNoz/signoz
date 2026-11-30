import { useCallback } from 'react';
import { getFilterQueryData } from 'container/LogDetailedView/logAttributeActions.utils';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import { DataTypes } from 'types/api/queryBuilder/queryAutocompleteResponse';
import { Query } from 'types/api/queryBuilder/queryBuilderData';
import { ScalarFieldValue } from 'utils/stringUtils';

export const useAddToQuery = (): ((
	fieldKey: string,
	fieldValue: ScalarFieldValue,
	operator: string,
	dataType?: DataTypes,
) => void) => {
	const { currentQuery, redirectWithQueryBuilderData } = useQueryBuilder();

	return useCallback(
		(
			fieldKey: string,
			fieldValue: ScalarFieldValue,
			operator: string,
			dataType?: DataTypes,
		): void => {
			const nextQuery: Query = {
				...currentQuery,
				builder: {
					...currentQuery.builder,
					queryData: currentQuery.builder.queryData.map((item) =>
						getFilterQueryData(item, { fieldKey, dataType }, fieldValue, operator),
					),
				},
			};

			redirectWithQueryBuilderData(nextQuery);
		},
		[currentQuery, redirectWithQueryBuilderData],
	);
};
