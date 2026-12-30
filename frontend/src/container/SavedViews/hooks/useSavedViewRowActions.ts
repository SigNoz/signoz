import { useCallback } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCopyToClipboard } from 'react-use';
import { toast } from '@signozhq/ui/toast';
import {
	getGetSavedViewQueryOptions,
	updateSavedView,
	useDeleteSavedView,
} from 'api/generated/services/saved-view';
import {
	RenderErrorResponseDTO,
	SavedviewtypesSavedViewDTO,
	SavedviewtypesSourceDTO,
} from 'api/generated/services/sigNoz.schemas';
import { ErrorType } from 'api/generatedAPIInstance';
import { useAppLocation } from 'lib/router/useAppLocation';
import { getAbsoluteUrl } from 'utils/basePath';
import { toAPIError } from 'utils/errorUtils';
import { useTimeSearchParams } from 'hooks/useTimeSearchParams';

import {
	SAVED_VIEW_SCHEMA_VERSION,
	SAVED_VIEW_TOAST_POSITION,
} from '../constants';
import { SavedViewEventKeys, SavedViewEvents } from '../events';
import { UseSavedViewRowActionsResult } from '../types';
import { getSavedViewPath } from '../utils/getSavedViewPath';
import { invalidateSavedViews } from '../utils/invalidateSavedViews';
import { useActiveSavedView } from './useActiveSavedView';
import { useSavedViewLogEvent } from './useSavedViewLogEvent';

function showErrorToast(error: unknown, fallback: string): void {
	toast.danger(
		toAPIError(
			error as ErrorType<RenderErrorResponseDTO>,
			fallback,
		).getErrorMessage(),
		{ action: { label: 'Dismiss' }, position: SAVED_VIEW_TOAST_POSITION },
	);
}

export function useSavedViewRowActions(
	source: SavedviewtypesSourceDTO,
): UseSavedViewRowActionsResult {
	const queryClient = useQueryClient();
	const { pathname } = useAppLocation();
	const timeSearch = useTimeSearchParams();
	const [, copyToClipboard] = useCopyToClipboard();
	const logSavedViewEvent = useSavedViewLogEvent(source);
	const { view: activeView, hasUnsavedChanges } = useActiveSavedView(source);
	// The update replaces the whole spec, so it starts from the stored view, not
	// the list row, which can be stale. Without read on the view, the list row is
	// the only copy there is.
	const { mutateAsync: renameSavedView, isLoading: isRenaming } = useMutation(
		async ({
			view,
			displayName,
		}: {
			view: SavedviewtypesSavedViewDTO;
			displayName: string;
		}) => {
			let { spec } = view;
			try {
				({
					data: { spec },
				} = await queryClient.fetchQuery(
					getGetSavedViewQueryOptions({ id: view.id }),
				));
			} catch (error) {
				if ((error as ErrorType<unknown>).response?.status !== 403) {
					throw error;
				}
			}
			await updateSavedView(
				{ id: view.id },
				{
					source,
					schemaVersion: SAVED_VIEW_SCHEMA_VERSION,
					spec: { ...spec, displayName },
				},
			);
		},
	);
	const { mutateAsync: deleteSavedView, isLoading: isDeleting } =
		useDeleteSavedView();

	const copyViewLink = useCallback(
		(view: SavedviewtypesSavedViewDTO): void => {
			copyToClipboard(
				getAbsoluteUrl(getSavedViewPath(pathname, view, timeSearch)),
			);
			const options = { position: SAVED_VIEW_TOAST_POSITION };
			if (hasUnsavedChanges && view.id === activeView?.id) {
				toast.warning('Link copied without your unsaved changes', options);
			} else {
				toast.success('Link copied', options);
			}
			logSavedViewEvent(SavedViewEvents.LinkCopied, {
				[SavedViewEventKeys.ViewId]: view.id,
			});
		},
		[
			pathname,
			timeSearch,
			copyToClipboard,
			logSavedViewEvent,
			hasUnsavedChanges,
			activeView?.id,
		],
	);

	const copyViewId = useCallback(
		(view: SavedviewtypesSavedViewDTO): void => {
			copyToClipboard(view.id);
			toast.success('View ID copied', { position: SAVED_VIEW_TOAST_POSITION });
		},
		[copyToClipboard],
	);

	const renameView = useCallback(
		async (
			view: SavedviewtypesSavedViewDTO,
			displayName: string,
		): Promise<boolean> => {
			try {
				await renameSavedView({ view, displayName });
				await invalidateSavedViews(queryClient, source, view.id);
				toast.success('View updated', { position: SAVED_VIEW_TOAST_POSITION });
				logSavedViewEvent(SavedViewEvents.ViewDetailsEdited, {
					[SavedViewEventKeys.ViewId]: view.id,
				});
				return true;
			} catch (error) {
				showErrorToast(error, 'Could not update the view');
				return false;
			}
		},
		[renameSavedView, source, queryClient, logSavedViewEvent],
	);

	// The deleted view's own query is left alone: refetching it would fail
	// while the header still has it selected.
	const deleteView = useCallback(
		async (view: SavedviewtypesSavedViewDTO): Promise<boolean> => {
			try {
				await deleteSavedView({ pathParams: { id: view.id } });
				await invalidateSavedViews(queryClient, source);
				toast.success('View deleted', { position: SAVED_VIEW_TOAST_POSITION });
				logSavedViewEvent(SavedViewEvents.ViewDeleted, {
					[SavedViewEventKeys.ViewId]: view.id,
				});
				return true;
			} catch (error) {
				showErrorToast(error, 'Could not delete the view');
				return false;
			}
		},
		[deleteSavedView, source, queryClient, logSavedViewEvent],
	);

	return {
		copyViewLink,
		copyViewId,
		renameView,
		deleteView,
		isRenaming,
		isDeleting,
	};
}
