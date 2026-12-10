import { useRef } from 'react';
import { useForm, type UseFormReturn } from 'react-hook-form';
import { toast } from '@signozhq/ui/toast';
import {
	type CatalogEntryResponseDTO,
	type ConnectionDetailResponseDTO,
	ConnectorAuthModeDTO,
	type CreateConnectionRequestDTO,
} from '@signozhq/noz-client';
import { resolveAssistantError } from 'container/AIAssistant/utils/resolveAssistantError';

import { useCreateConnectorConnection } from 'pages/Settings/AIConnectors/hooks/useConnectors';
import {
	buildIdempotencyKey,
	collectTrimmedCredentials,
	getAuthRecipe,
} from 'pages/Settings/AIConnectors/utils';
import type { ConnectConnectorFormValues } from '../types';

interface UseConnectConnectorFormReturn {
	form: UseFormReturn<ConnectConnectorFormValues>;
	submit: () => Promise<void>;
	isSubmitting: boolean;
	errorMessage: string | null;
}

interface CreateAttempt {
	payload: string;
	idempotencyKey: string;
}

export function useConnectConnectorForm(
	entry: CatalogEntryResponseDTO,
	onCreated: (connection: ConnectionDetailResponseDTO) => void,
): UseConnectConnectorFormReturn {
	const createMutation = useCreateConnectorConnection();
	const form = useForm<ConnectConnectorFormValues>({
		mode: 'onChange',
		defaultValues: {
			displayName: entry.displayName,
			namespaceSlug: '',
			providerSite: entry.defaultSite,
			authMode: entry.authRecipes[0]?.mode ?? ConnectorAuthModeDTO.none,
			credentials: {},
			resourcesEnabled: true,
			routingNote: '',
		},
	});
	// A retry of an unchanged payload reuses its key; any edit sends a new one.
	const lastAttemptRef = useRef<CreateAttempt | null>(null);

	const create = (values: ConnectConnectorFormValues): void => {
		const recipe = getAuthRecipe(entry.authRecipes, values.authMode);
		if (!recipe) {
			return;
		}
		const body: CreateConnectionRequestDTO = {
			connectorKey: entry.connectorKey,
			displayName: values.displayName.trim(),
			namespaceSlug: values.namespaceSlug.trim() || undefined,
			providerSite: values.providerSite || undefined,
			authMode: recipe.mode,
			credentials: collectTrimmedCredentials(recipe.fields, values.credentials),
			resourcesEnabled: values.resourcesEnabled,
			routingNote: values.routingNote.trim() || undefined,
		};
		const payload = JSON.stringify(body);
		if (lastAttemptRef.current?.payload !== payload) {
			lastAttemptRef.current = {
				payload,
				idempotencyKey: buildIdempotencyKey(entry.connectorKey),
			};
		}
		createMutation.mutate(
			{ body, idempotencyKey: lastAttemptRef.current.idempotencyKey },
			{
				onSuccess: (created) => {
					toast.success(
						`${created.displayName} connected (${created.toolCount} tools discovered)`,
					);
					onCreated(created);
				},
			},
		);
	};

	return {
		form,
		submit: form.handleSubmit(create),
		isSubmitting: createMutation.isLoading,
		errorMessage: createMutation.error
			? resolveAssistantError(
					createMutation.error,
					'Failed to connect external MCP server.',
				).message
			: null,
	};
}
