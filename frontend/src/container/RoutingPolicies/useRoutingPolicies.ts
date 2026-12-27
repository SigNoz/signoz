import { useCallback, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAppLocation } from 'lib/router/useAppLocation';
import { navigate } from 'lib/router/navigation';
import { toast } from '@signozhq/ui/toast';
import { GetRoutingPoliciesResponse } from 'api/routingPolicies/getRoutingPolicies';
import { REACT_QUERY_KEY } from 'constants/reactQueryKeys';
import { useCreateRoutingPolicy } from 'hooks/routingPolicies/useCreateRoutingPolicy';
import { useDeleteRoutingPolicy } from 'hooks/routingPolicies/useDeleteRoutingPolicy';
import { useChannelOptions } from 'hooks/notificationChannels/useChannelOptions';
import { useGetRoutingPolicies } from 'hooks/routingPolicies/useGetRoutingPolicies';
import { useUpdateRoutingPolicy } from 'hooks/routingPolicies/useUpdateRoutingPolicy';
import useDebouncedFn from 'hooks/useDebouncedFunction';
import useUrlQuery from 'hooks/useUrlQuery';
import { SuccessResponseV2 } from 'types/api';

import {
	PolicyDetailsModalMode,
	PolicyDetailsModalState,
	RoutingPolicy,
	UseRoutingPoliciesReturn,
} from './types';
import {
	mapApiResponseToRoutingPolicies,
	mapRoutingPolicyToCreateApiPayload,
	mapRoutingPolicyToUpdateApiPayload,
} from './utils';

import './styles.scss';

function useRoutingPolicies(): UseRoutingPoliciesReturn {
	const queryClient = useQueryClient();
	const urlQuery = useUrlQuery();
	const location = useAppLocation();

	// Local state
	const [searchTerm, setSearchTerm] = useState(() => {
		const searchFromUrlQuery = urlQuery.get('search');
		if (searchFromUrlQuery) {
			return searchFromUrlQuery;
		}
		const search =
			(typeof window !== 'undefined' && window.location.search) ||
			location.search ||
			'';
		return new URLSearchParams(search).get('search') || '';
	});
	const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
	const [policyDetailsModalState, setPolicyDetailsModalState] =
		useState<PolicyDetailsModalState>({
			mode: null,
			isOpen: false,
		});
	const [selectedRoutingPolicy, setSelectedRoutingPolicy] =
		useState<RoutingPolicy | null>(null);

	const updateUrlWithSearch = useDebouncedFn((value) => {
		const searchValue = value as string;
		const search =
			(typeof window !== 'undefined' && window.location.search) || location.search;
		const params = new URLSearchParams(search);
		if (searchValue) {
			params.set('search', searchValue);
		} else {
			params.delete('search');
		}
		const url = `/alerts?${params.toString()}`;
		navigate(url, { replace: true });
	}, 300);

	const handleSearch = (value: string): void => {
		setSearchTerm(value);
		updateUrlWithSearch(value);
	};

	// Routing Policies list
	const {
		data: routingPolicies,
		refetch: refetchRoutingPolicies,
		isFetching: isFetchingRoutingPolicies,
		isLoading: isLoadingRoutingPolicies,
		isError: isErrorRoutingPolicies,
	} = useGetRoutingPolicies();

	const routingPoliciesData = useMemo(() => {
		const unfilteredRoutingPolicies = mapApiResponseToRoutingPolicies(
			routingPolicies as SuccessResponseV2<GetRoutingPoliciesResponse>,
		);
		return unfilteredRoutingPolicies.filter(
			(routingPolicy) =>
				routingPolicy.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
				routingPolicy.description?.toLowerCase().includes(searchTerm.toLowerCase()),
		);
	}, [routingPolicies, searchTerm]);

	// Channels list
	const {
		data: channels,
		isLoading: isLoadingChannels,
		isError: isErrorChannels,
		refetch: refetchChannels,
	} = useChannelOptions();

	const refreshChannels = (): void => {
		void refetchChannels();
	};

	// Handlers
	const handlePolicyDetailsModalOpen = useCallback(
		(mode: PolicyDetailsModalMode, routingPolicy: RoutingPolicy | null): void => {
			if (routingPolicy) {
				setSelectedRoutingPolicy(routingPolicy);
			}
			setPolicyDetailsModalState({
				isOpen: true,
				mode,
			});
		},
		[],
	);

	const handlePolicyDetailsModalClose = (): void => {
		setSelectedRoutingPolicy(null);
		setPolicyDetailsModalState({
			isOpen: false,
			mode: null,
		});
	};

	const handleDeleteModalOpen = useCallback(
		(routingPolicy: RoutingPolicy): void => {
			setSelectedRoutingPolicy(routingPolicy);
			setIsDeleteModalOpen(true);
		},
		[],
	);

	const handleDeleteModalClose = (): void => {
		setSelectedRoutingPolicy(null);
		setIsDeleteModalOpen(false);
	};

	// Create Routing Policy
	const { mutate: createRoutingPolicy, isPending: isCreating } =
		useCreateRoutingPolicy();

	// Update Routing Policy
	const { mutate: updateRoutingPolicy, isPending: isUpdating } =
		useUpdateRoutingPolicy();

	// Policy Details Modal Action (Create or Update)
	const handlePolicyDetailsModalAction = (
		mode: PolicyDetailsModalMode,
		routingPolicyData: {
			name: string;
			expression: string;
			channels: string[];
			description: string;
		},
	): void => {
		if (mode === 'create') {
			createRoutingPolicy(
				{
					payload: mapRoutingPolicyToCreateApiPayload(
						routingPolicyData.name,
						routingPolicyData.expression,
						routingPolicyData.channels,
						routingPolicyData.description,
					),
				},
				{
					onSuccess: () => {
						toast.success('Routing policy created successfully');
						void queryClient.invalidateQueries({
							queryKey: [REACT_QUERY_KEY.GET_ROUTING_POLICIES],
						});
						handlePolicyDetailsModalClose();
					},
					onError: (error) => {
						toast.danger(`Error: ${error.message}`, {
							action: { label: 'Dismiss' },
						});
					},
				},
			);
		} else if (mode === 'edit' && selectedRoutingPolicy) {
			updateRoutingPolicy(
				{
					id: selectedRoutingPolicy.id,
					payload: mapRoutingPolicyToUpdateApiPayload(
						routingPolicyData.name,
						routingPolicyData.expression,
						routingPolicyData.channels,
						routingPolicyData.description,
					),
				},
				{
					onSuccess: () => {
						toast.success('Routing policy updated successfully');
						void queryClient.invalidateQueries({
							queryKey: [REACT_QUERY_KEY.GET_ROUTING_POLICIES],
						});
						handlePolicyDetailsModalClose();
					},
					onError: () => {
						toast.danger('Failed to update routing policy', {
							action: { label: 'Dismiss' },
						});
					},
				},
			);
		}
	};

	// Policy Details Modal Action Loading (Creating or Updating)
	const isPolicyDetailsModalActionLoading = useMemo(() => {
		if (policyDetailsModalState.mode === 'create') {
			return isCreating;
		}
		if (policyDetailsModalState.mode === 'edit') {
			return isUpdating;
		}
		return false;
	}, [policyDetailsModalState.mode, isCreating, isUpdating]);

	// Delete Routing Policy
	const { mutate: deleteRoutingPolicy, isPending: isDeletingRoutingPolicy } =
		useDeleteRoutingPolicy();

	const handleDeleteRoutingPolicy = (): void => {
		if (!selectedRoutingPolicy) {
			return;
		}
		deleteRoutingPolicy(selectedRoutingPolicy.id, {
			onSuccess: () => {
				toast.success('Routing policy deleted successfully');
				void queryClient.invalidateQueries({
					queryKey: [REACT_QUERY_KEY.GET_ROUTING_POLICIES],
				});
				handleDeleteModalClose();
			},
			onError: () => {
				toast.danger('Failed to delete routing policy', {
					action: { label: 'Dismiss' },
				});
			},
		});
	};

	return {
		// Routing Policies
		selectedRoutingPolicy,
		routingPoliciesData,
		isLoadingRoutingPolicies,
		isFetchingRoutingPolicies,
		isErrorRoutingPolicies,
		refetchRoutingPolicies,
		// Channels
		channels,
		isLoadingChannels,
		isErrorChannels,
		refreshChannels,
		// Search
		searchTerm,
		setSearchTerm: handleSearch,
		// Delete Modal
		isDeleteModalOpen,
		handleDeleteModalOpen,
		handleDeleteModalClose,
		handleDeleteRoutingPolicy,
		isDeletingRoutingPolicy,
		// Policy Details Modal
		policyDetailsModalState,
		isPolicyDetailsModalActionLoading,
		handlePolicyDetailsModalAction,
		handlePolicyDetailsModalOpen,
		handlePolicyDetailsModalClose,
	};
}

export default useRoutingPolicies;
