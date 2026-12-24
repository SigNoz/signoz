import { type ReactNode, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from '@signozhq/ui/toast';
import { Typography } from '@signozhq/ui/typography';
import logEvent from 'api/common/logEvent';
import {
	invalidateListDashboardsForUserV2,
	useDeleteDashboardV2,
} from 'api/generated/services/dashboard';
import { useDeleteConfirm } from 'components/DeleteConfirmModal/useDeleteConfirm';
import ROUTES from 'constants/routes';
import { useDashboardPreferencesStore } from 'hooks/dashboard/useDashboardPreference';
import { navigate } from 'lib/router/navigation';
import { DashboardDetailEvents } from 'pages/DashboardPage/constants/events';
import { useErrorModal } from 'providers/ErrorModalProvider';
import APIError from 'types/api/error';

interface UseDeleteDashboardActionArgs {
	dashboardId: string;
	dashboardName: string;
	panelCount: number;
}

interface UseDeleteDashboardAction {
	/** Must be rendered in the calling component for the modal to appear. */
	contextHolder: ReactNode;
	confirmDeleteDashboard: () => void;
}

/**
 * Deletes the open dashboard through the v2 endpoint behind the shared
 * destructive confirmation, then drops its local preferences, refreshes the
 * dashboard list cache and sends the user back to the list.
 */
export function useDeleteDashboardAction({
	dashboardId,
	dashboardName,
	panelCount,
}: UseDeleteDashboardActionArgs): UseDeleteDashboardAction {
	const queryClient = useQueryClient();
	const { showErrorModal } = useErrorModal();
	const { contextHolder, confirmDelete } = useDeleteConfirm();
	const removePreferences = useDashboardPreferencesStore(
		(state) => state.removePreferences,
	);

	const { mutate: deleteDashboard } = useDeleteDashboardV2({
		mutation: {
			onSuccess: async (_response, { pathParams: { id } }): Promise<void> => {
				void logEvent(DashboardDetailEvents.Deleted, {
					dashboardId: id,
					panelCount,
				});
				removePreferences(id);
				await invalidateListDashboardsForUserV2(queryClient);
				toast.success('Dashboard deleted successfully');
				navigate(ROUTES.ALL_DASHBOARD, { replace: true });
			},
			onError: (error: unknown): void => {
				showErrorModal(error as APIError);
			},
		},
	});

	const confirmDeleteDashboard = useCallback((): void => {
		confirmDelete({
			title: (
				<Typography
					variant="paragraph"
					size="medium"
					weight="bold"
					color="inherit"
					as="h5"
					marginY={4}
					textOverflow="wrap"
				>
					Are you sure you want to delete the
					<Typography
						variant="paragraph"
						size="medium"
						weight="medium"
						color="danger"
						as="span"
						textOverflow="wrap"
					>
						{' '}
						{dashboardName}{' '}
					</Typography>
					dashboard?
				</Typography>
			),
			content: 'This action cannot be undone.',
			// Keeps the Delete button loading until the mutation settles, then closes.
			onConfirm: () =>
				new Promise<void>((resolve) => {
					deleteDashboard(
						{ pathParams: { id: dashboardId } },
						{ onSettled: () => resolve() },
					);
				}),
		});
	}, [confirmDelete, dashboardName, deleteDashboard, dashboardId]);

	return { contextHolder, confirmDeleteDashboard };
}
