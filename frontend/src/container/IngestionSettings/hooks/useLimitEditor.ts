import { useCallback, useState } from 'react';
import { useForm } from 'react-hook-form';
import {
	useCreateIngestionLimit,
	useUpdateIngestionLimit,
} from 'api/generated/services/gateway';
import type { RenderErrorResponseDTO } from 'api/generated/services/sigNoz.schemas';
import type { AxiosError } from 'axios';
import { useNotifications } from 'hooks/useNotifications';

import type {
	EditingLimit,
	LimitFormValues,
	UseLimitEditorReturn,
} from '../types';
import { toLimitConfig, toLimitFormValues } from '../utils';

const ALERT_HINT = "Set up an alert to know when you're close to hitting it.";

/** The one limit being added or edited, across every key on the page. */
export function useLimitEditor(
	refetchKeys: () => Promise<void>,
): UseLimitEditorReturn {
	const { notifications } = useNotifications();
	const [editing, setEditing] = useState<EditingLimit | null>(null);
	const [saveError, setSaveError] = useState<string | null>(null);
	const form = useForm<LimitFormValues>({ defaultValues: toLimitFormValues() });
	const { reset, getValues } = form;

	const { mutate: createLimit, isLoading: isCreating } =
		useCreateIngestionLimit<AxiosError<RenderErrorResponseDTO>>();
	const { mutate: updateLimit, isLoading: isUpdating } =
		useUpdateIngestionLimit<AxiosError<RenderErrorResponseDTO>>();

	const startEditing = useCallback<UseLimitEditorReturn['startEditing']>(
		(apiKey, signal, limit) => {
			setSaveError(null);
			setEditing({ keyId: apiKey.id, signal, limitId: limit?.id });
			reset(toLimitFormValues(limit?.config));
		},
		[reset],
	);

	const discard = useCallback((): void => {
		setSaveError(null);
		setEditing(null);
	}, []);

	const save = useCallback((): void => {
		if (!editing) {
			return;
		}
		const { keyId, signal, limitId } = editing;
		if (!keyId) {
			notifications.error({
				message: 'Invalid ingestion key',
				description: 'Cannot create limit for ingestion key without a valid ID',
			});
			return;
		}

		const config = toLimitConfig(getValues(), signal);
		const action = limitId ? 'update' : 'create';
		const options = {
			onSuccess: (): void => {
				notifications.success({
					message: `Limit ${action}d successfully`,
					description: ALERT_HINT,
				});
				discard();
				void refetchKeys();
			},
			onError: (error: AxiosError<RenderErrorResponseDTO>): void => {
				setSaveError(
					error.response?.data?.error?.message || `Failed to ${action} limit`,
				);
			},
		};

		if (limitId) {
			updateLimit({ pathParams: { limitId }, data: { config } }, options);
		} else {
			createLimit({ data: { keyId, signal: signal.name, config } }, options);
		}
	}, [
		createLimit,
		discard,
		editing,
		getValues,
		notifications,
		refetchKeys,
		updateLimit,
	]);

	return {
		form,
		editing,
		isSaving: isCreating || isUpdating,
		saveError,
		startEditing,
		discard,
		save,
	};
}
