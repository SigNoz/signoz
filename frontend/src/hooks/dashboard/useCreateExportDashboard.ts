import { useCallback } from 'react';
import { useMutation } from '@tanstack/react-query';
import { createDashboardV2 } from 'api/generated/services/dashboard';
import { useErrorModal } from 'providers/ErrorModalProvider';
import APIError from 'types/api/error';

import type { ExportDashboard } from './useExportDashboards';

interface UseCreateExportDashboardParams {
	title: string;
	onCreated: (dashboard: ExportDashboard) => void;
}

interface UseCreateExportDashboardResult {
	create: () => void;
	isLoading: boolean;
}

/**
 * "Create a new dashboard to export into". Uses the Perses-spec `createDashboardV2`
 * and normalizes to an `ExportDashboard`.
 */
export function useCreateExportDashboard({
	title,
	onCreated,
}: UseCreateExportDashboardParams): UseCreateExportDashboardResult {
	const { showErrorModal } = useErrorModal();

	const onError = useCallback(
		(error: unknown): void => showErrorModal(error as APIError),
		[showErrorModal],
	);

	// `onCreated` travels with the call: it closes over the query being exported,
	// which the caller drops when the dialog closes before the response.
	const createDashboardMutation = useMutation({
		mutationFn: ({ title }: UseCreateExportDashboardParams) =>
			createDashboardV2({
				schemaVersion: 'v6',
				generateName: true,
				tags: null,
				spec: {
					display: { name: title },
					layouts: [],
					panels: {},
					variables: [],
				},
			}),

		onSuccess: (created, params) => {
			params.onCreated({ id: created.data.id, title: params.title });
		},

		onError,
	});

	const create = useCallback((): void => {
		createDashboardMutation.mutate({ title, onCreated });
	}, [createDashboardMutation, title, onCreated]);

	return {
		create,
		isLoading: createDashboardMutation.isPending,
	};
}
