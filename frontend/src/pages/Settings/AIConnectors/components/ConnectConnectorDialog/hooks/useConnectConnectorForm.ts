import { useMemo, useState } from 'react';
import { SelectItemKind } from '@signozhq/ui/select';
import { toast } from '@signozhq/ui/toast';
import logEvent from 'api/common/logEvent';
import {
	ConnectorAuthModeDTO,
	type CatalogEntryDTO,
	type ConnectionDetailDTO,
} from 'api/ai-assistant/connectors.types';
import { resolveAssistantError } from 'container/AIAssistant/utils/resolveAssistantError';

import { AIConnectorEvents } from 'pages/Settings/AIConnectors/events';
import { useCreateConnectorConnection } from 'pages/Settings/AIConnectors/hooks/useConnectors';
import {
	areRequiredCredentialsFilled,
	buildIdempotencyKey,
	collectTrimmedCredentials,
	isValidNamespaceSlug,
} from 'pages/Settings/AIConnectors/utils';

interface ConnectConnectorForm {
	displayName: string;
	namespaceSlug: string;
	providerSite: string;
	authMode: ConnectorAuthModeDTO;
	credentials: Record<string, string>;
	resourcesEnabled: boolean;
	routingNote: string;
	errorMessage: string | null;
	siteItems: {
		type: typeof SelectItemKind.Item;
		value: string;
		label: string;
	}[];
	slugValid: boolean;
	canSubmit: boolean;
	isSubmitting: boolean;
	setDisplayName: (value: string) => void;
	setNamespaceSlug: (value: string) => void;
	setProviderSite: (value: string) => void;
	setAuthMode: (mode: ConnectorAuthModeDTO) => void;
	setCredential: (fieldName: string, value: string) => void;
	setResourcesEnabled: (value: boolean) => void;
	setRoutingNote: (value: string) => void;
	submit: () => Promise<void>;
}

// Every field edit mints a new idempotency key, so a retry after a change is a new request.
export function useConnectConnectorForm(
	entry: CatalogEntryDTO,
	onCreated: (connection: ConnectionDetailDTO) => void,
): ConnectConnectorForm {
	const createMutation = useCreateConnectorConnection();
	const [displayName, setDisplayName] = useState(entry.displayName);
	const [namespaceSlug, setNamespaceSlug] = useState('');
	const [providerSite, setProviderSite] = useState(entry.defaultSite);
	const [authMode, setAuthMode] = useState<ConnectorAuthModeDTO>(
		entry.authRecipes[0]?.mode ?? ConnectorAuthModeDTO.api_app_key,
	);
	const [credentials, setCredentials] = useState<Record<string, string>>({});
	const [resourcesEnabled, setResourcesEnabled] = useState(true);
	const [routingNote, setRoutingNote] = useState('');
	const [errorMessage, setErrorMessage] = useState<string | null>(null);
	const [idempotencyKey, setIdempotencyKey] = useState(() =>
		buildIdempotencyKey(entry.connectorKey),
	);

	const selectedRecipe = useMemo(
		() =>
			entry.authRecipes.find((recipe) => recipe.mode === authMode) ??
			entry.authRecipes[0],
		[entry, authMode],
	);

	const siteItems = useMemo(
		() =>
			entry.sites.map((site) => ({
				type: SelectItemKind.Item,
				value: site.code,
				label: site.label,
			})),
		[entry],
	);

	const withKeyReset =
		<T extends unknown[]>(update: (...args: T) => void) =>
		(...args: T): void => {
			update(...args);
			setIdempotencyKey(buildIdempotencyKey(entry.connectorKey));
		};

	const slugValid = isValidNamespaceSlug(namespaceSlug);
	const requiredFieldsFilled = selectedRecipe
		? areRequiredCredentialsFilled(selectedRecipe.fields, credentials)
		: false;
	const canSubmit =
		displayName.trim().length > 0 &&
		slugValid &&
		requiredFieldsFilled &&
		!createMutation.isLoading;

	const submit = async (): Promise<void> => {
		if (!canSubmit || !selectedRecipe) {
			return;
		}
		setErrorMessage(null);
		try {
			const created = await createMutation.mutateAsync({
				body: {
					connectorKey: entry.connectorKey,
					displayName: displayName.trim(),
					namespaceSlug: namespaceSlug.trim() || undefined,
					providerSite: providerSite || undefined,
					authMode: selectedRecipe.mode,
					credentials: collectTrimmedCredentials(selectedRecipe.fields, credentials),
					resourcesEnabled,
					routingNote: routingNote.trim() || undefined,
				},
				idempotencyKey,
			});
			void logEvent(AIConnectorEvents.Connected, {
				connectorKey: created.connectorKey,
				connectionId: created.id,
				authMode: created.authMode ?? undefined,
				providerSite: created.providerSite ?? undefined,
				toolCount: created.toolCount,
				resourcesEnabled: created.resourcesEnabled,
				hasRoutingNote: Boolean(created.routingNote),
			});
			toast.success(
				`${created.displayName} connected (${created.toolCount} tools discovered)`,
			);
			onCreated(created);
		} catch (err) {
			const resolved = resolveAssistantError(
				err,
				'Failed to connect external MCP server.',
			);
			void logEvent(AIConnectorEvents.ConnectFailed, {
				connectorKey: entry.connectorKey,
				authMode: selectedRecipe.mode,
				providerSite: providerSite || undefined,
				errorCode: resolved.code ?? 'unknown',
			});
			setErrorMessage(resolved.message);
		}
	};

	return {
		displayName,
		namespaceSlug,
		providerSite,
		authMode,
		credentials,
		resourcesEnabled,
		routingNote,
		errorMessage,
		siteItems,
		slugValid,
		canSubmit,
		isSubmitting: createMutation.isLoading,
		setDisplayName: withKeyReset(setDisplayName),
		setNamespaceSlug: withKeyReset(setNamespaceSlug),
		setProviderSite: withKeyReset(setProviderSite),
		setAuthMode: withKeyReset((mode: ConnectorAuthModeDTO) => {
			setAuthMode(mode);
			setCredentials({});
		}),
		setCredential: withKeyReset((fieldName: string, value: string) =>
			setCredentials((prev) => ({ ...prev, [fieldName]: value })),
		),
		setResourcesEnabled: withKeyReset(setResourcesEnabled),
		setRoutingNote: withKeyReset(setRoutingNote),
		submit,
	};
}
