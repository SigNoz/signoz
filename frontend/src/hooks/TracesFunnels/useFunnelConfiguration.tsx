import { useCallback, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { LOCALSTORAGE } from 'constants/localStorage';
import { REACT_QUERY_KEY } from 'constants/reactQueryKeys';
import useDebounce from 'hooks/useDebounce';
import { useLocalStorage } from 'hooks/useLocalStorage';
import { useNotifications } from 'hooks/useNotifications';
import { isEqual } from 'lodash-es';
import { useFunnelContext } from 'pages/TracesFunnels/FunnelContext';
import { BaseAutocompleteData } from 'types/api/queryBuilder/queryAutocompleteResponse';
import { FunnelData, FunnelStepData } from 'types/api/traceFunnels';

import { useUpdateFunnelSteps } from './useFunnels';

interface UseFunnelConfiguration {
	isPopoverOpen: boolean;
	setIsPopoverOpen: (isPopoverOpen: boolean) => void;
	steps: FunnelStepData[];
	isSaving: boolean;
}

// Add this helper function
export const normalizeSteps = (steps: FunnelStepData[]): FunnelStepData[] => {
	if (steps.some((step) => !step.filters)) {
		return steps;
	}

	return steps.map((step) => ({
		...step,
		filters: {
			...step.filters,
			items: step.filters.items.map((item) => {
				const {
					id: _unusedId,
					isIndexed: _isIndexed,
					...keyObj
				} = item.key as BaseAutocompleteData;
				return {
					id: '',
					key: keyObj,
					value: item.value,
					op: item.op,
				};
			}),
		},
	}));
};

export default function useFunnelConfiguration({
	funnel,
	triggerAutoSave = false,
	showNotifications = false,
}: {
	funnel: FunnelData;
	triggerAutoSave?: boolean;
	showNotifications?: boolean;
}): UseFunnelConfiguration {
	const { notifications } = useNotifications();
	const queryClient = useQueryClient();
	const {
		steps,
		lastUpdatedSteps,
		setLastUpdatedSteps,
		handleRestoreSteps,
		selectedTime,
		setIsUpdatingFunnel,
	} = useFunnelContext();

	// State management
	const [isPopoverOpen, setIsPopoverOpen] = useState(false);

	const debouncedSteps = useDebounce(steps, 200);

	// Derived state
	const lastSavedStepsStateRef = useRef<FunnelStepData[]>(steps);
	const hasRestoredFromLocalStorage = useRef(false);

	// localStorage hook for funnel steps
	const localStorageKey = `${LOCALSTORAGE.FUNNEL_STEPS}_${funnel.funnel_id}`;
	const [
		localStorageSavedSteps,
		setLocalStorageSavedSteps,
		clearLocalStorageSavedSteps,
	] = useLocalStorage<FunnelStepData[] | null>(localStorageKey, null);

	const hasStepsChanged = useCallback(() => {
		const normalizedLastSavedSteps = normalizeSteps(
			lastSavedStepsStateRef.current,
		);
		const normalizedDebouncedSteps = normalizeSteps(debouncedSteps);
		return !isEqual(normalizedDebouncedSteps, normalizedLastSavedSteps);
	}, [debouncedSteps]);

	// Handle localStorage for funnel steps
	useEffect(() => {
		// Restore from localStorage on first run if
		if (!hasRestoredFromLocalStorage.current) {
			const savedSteps = localStorageSavedSteps;
			if (savedSteps) {
				handleRestoreSteps(savedSteps);
				hasRestoredFromLocalStorage.current = true;
				return;
			}
		}

		// Save steps to localStorage
		if (hasStepsChanged()) {
			setLocalStorageSavedSteps(debouncedSteps);
		}
	}, [
		debouncedSteps,
		funnel.funnel_id,
		hasStepsChanged,
		handleRestoreSteps,
		localStorageSavedSteps,
		setLocalStorageSavedSteps,
		queryClient,
		selectedTime,
		lastUpdatedSteps,
	]);

	const updateStepsMutation = useUpdateFunnelSteps(
		funnel.funnel_id,
		notifications,
		{
			onSuccess: (data, { steps: savedSteps }) => {
				const updatedFunnelSteps = data?.payload?.steps;

				if (!updatedFunnelSteps) {
					return;
				}

				// Clear localStorage since steps are saved successfully
				clearLocalStorageSavedSteps();

				queryClient.setQueryData(
					[REACT_QUERY_KEY.GET_FUNNEL_DETAILS, funnel.funnel_id],
					(oldData: any) => {
						if (!oldData?.payload) {
							return oldData;
						}
						return {
							...oldData,
							payload: {
								...oldData.payload,
								steps: updatedFunnelSteps,
							},
						};
					},
				);

				lastSavedStepsStateRef.current = updatedFunnelSteps;

				const hasIncompleteStepFields = updatedFunnelSteps.some(
					(step) => step.service_name === '' || step.span_name === '',
				);

				// Only validate if funnel steps definitions
				if (!hasIncompleteStepFields) {
					setLastUpdatedSteps(savedSteps);
				}

				// Show success notification only when requested
				if (showNotifications) {
					notifications.success({
						message: 'Success',
						description: 'Funnel configuration updated successfully',
					});
				}
			},

			onError: (error) => {
				handleRestoreSteps(lastSavedStepsStateRef.current);
				queryClient.setQueryData(
					[REACT_QUERY_KEY.GET_FUNNEL_DETAILS, funnel.funnel_id],
					(oldData: any) => ({
						...oldData,
						payload: {
							...oldData.payload,
							steps: lastSavedStepsStateRef.current,
						},
					}),
				);

				// Show error notification only when requested
				if (showNotifications) {
					notifications.error({
						message: 'Failed to update funnel',
						description:
							error?.message ||
							'An error occurred while updating the funnel configuration',
					});
				}
			},
		},
	);

	// Saves `steps`, not `debouncedSteps`: the trigger resets, and the modal in trace
	// details closes, before the debounce catches up with an edit made just before.
	useEffect(() => {
		if (triggerAutoSave && !isEqual(steps, lastUpdatedSteps)) {
			setIsUpdatingFunnel(true);
			updateStepsMutation.mutate({
				funnel_id: funnel.funnel_id,
				steps,
				timestamp: Date.now(),
			});
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [triggerAutoSave]);

	return {
		isPopoverOpen,
		setIsPopoverOpen,
		steps,
		isSaving: updateStepsMutation.isPending,
	};
}
