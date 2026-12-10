import type { BadgeColorType } from '@signozhq/ui/badge';
import {
	type CatalogAuthRecipeResponseDTO,
	type CatalogCredentialFieldResponseDTO,
	type CatalogEntryResponseDTO,
	type ConnectorAuthModeDTO,
	ConnectorStatusDTO,
	type ConnectorToolSummaryResponseDTO,
	ErrorCodeDTO,
} from '@signozhq/noz-client';
import { RESERVED_NAMESPACE_SLUGS } from 'api/ai-assistant/connectors.types';
import { resolveAssistantError } from 'container/AIAssistant/utils/resolveAssistantError';

import { AUTH_MODE_LABELS } from './constants';
import type { ToolPolicyFilter } from './types';

const SLUG_REGEX = /^[a-z0-9](?:[a-z0-9_]*[a-z0-9])?$/;

export function buildIdempotencyKey(connectorKey: string): string {
	const uuid =
		typeof globalThis.crypto?.randomUUID === 'function'
			? globalThis.crypto.randomUUID()
			: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
	return `conn-${connectorKey}-${uuid}`;
}

export function isConnectorsDisabledError(err: unknown): boolean {
	if (!err) {
		return false;
	}
	return (
		resolveAssistantError(err, '').code === ErrorCodeDTO.connectors_disabled
	);
}

export function getStatusBadgeConfig(status: ConnectorStatusDTO): {
	label: string;
	color: BadgeColorType;
} {
	switch (status) {
		case ConnectorStatusDTO.healthy:
			return { label: 'Healthy', color: 'success' };
		case ConnectorStatusDTO.degraded:
			return { label: 'Degraded', color: 'warning' };
		case ConnectorStatusDTO.auth_invalid:
			return { label: 'Auth Invalid', color: 'danger' };
		case ConnectorStatusDTO.unhealthy:
			return { label: 'Unhealthy', color: 'danger' };
		case ConnectorStatusDTO.pending:
		default:
			return { label: 'Pending', color: 'secondary' };
	}
}

export function isToolReadOnly(
	annotations?: Record<string, unknown> | null,
): boolean {
	return annotations?.readOnlyHint === true;
}

export function filterConnectorTools(
	tools: ConnectorToolSummaryResponseDTO[],
	search: string,
	policyFilter: ToolPolicyFilter,
): ConnectorToolSummaryResponseDTO[] {
	const needle = search.trim().toLowerCase();
	return tools.filter((tool) => {
		if (policyFilter !== 'all' && tool.effectivePolicy !== policyFilter) {
			return false;
		}
		if (!needle) {
			return true;
		}
		const haystack = [tool.toolName, tool.title ?? '', tool.description ?? '']
			.join(' ')
			.toLowerCase();
		return haystack.includes(needle);
	});
}

export function formatLastChecked(iso?: string | null): string {
	if (!iso) {
		return 'Never checked';
	}
	const date = new Date(iso);
	if (Number.isNaN(date.getTime())) {
		return 'Never checked';
	}
	return date.toLocaleString(undefined, {
		month: 'short',
		day: 'numeric',
		hour: '2-digit',
		minute: '2-digit',
	});
}

export function isValidNamespaceSlug(rawSlug: string): boolean {
	const slug = rawSlug.trim();
	if (!slug) {
		return true;
	}
	if (
		slug.length > 40 ||
		slug.includes('__') ||
		RESERVED_NAMESPACE_SLUGS.includes(slug)
	) {
		return false;
	}
	return SLUG_REGEX.test(slug);
}

export function getSiteLabel(
	entry: CatalogEntryResponseDTO | undefined,
	siteCode?: string | null,
): string {
	if (!siteCode) {
		return 'Default region';
	}
	const matched = entry?.sites.find((site) => site.code === siteCode);
	return matched ? `${matched.label} (${matched.code})` : siteCode;
}

export function getAuthModeLabel(
	authMode?: ConnectorAuthModeDTO | null,
): string {
	return authMode ? AUTH_MODE_LABELS[authMode] : 'Unknown';
}

export function getAuthRecipe(
	authRecipes: CatalogAuthRecipeResponseDTO[],
	authMode: ConnectorAuthModeDTO,
): CatalogAuthRecipeResponseDTO | undefined {
	return (
		authRecipes.find((recipe) => recipe.mode === authMode) ?? authRecipes[0]
	);
}

export function validateCredential(
	field: CatalogCredentialFieldResponseDTO,
): (value: string | undefined) => true | string {
	return (value) =>
		!field.required || (value ?? '').trim().length > 0 || `Enter ${field.label}`;
}

export function collectTrimmedCredentials(
	fields: CatalogCredentialFieldResponseDTO[],
	values: Record<string, string>,
): Record<string, string> {
	const result: Record<string, string> = {};
	fields.forEach((field) => {
		const trimmed = (values[field.name] ?? '').trim();
		if (trimmed.length > 0) {
			result[field.name] = trimmed;
		}
	});
	return result;
}
