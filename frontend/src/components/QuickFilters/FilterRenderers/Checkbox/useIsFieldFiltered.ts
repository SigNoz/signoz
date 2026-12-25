import { useFieldFilterItems } from './useFieldFilterItems';

interface UseIsFieldFilteredProps {
	fieldKey: string;
	activeQueryIndex: number;
}

/**
 * Whether the active query has a clause of any operator on `fieldKey`.
 */
function useIsFieldFiltered({
	fieldKey,
	activeQueryIndex,
}: UseIsFieldFilteredProps): boolean {
	return useFieldFilterItems({ fieldKey, activeQueryIndex }).length > 0;
}

export default useIsFieldFiltered;
