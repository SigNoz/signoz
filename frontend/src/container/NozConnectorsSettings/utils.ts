import type { BadgeColorType } from '@signozhq/ui/badge';
import {
	ConnectorAuthModeDTO,
	ConnectorErrorCodeDTO,
	ConnectorStatusDTO,
	ConnectorToolPolicyDTO,
	ToolPolicySourceDTO,
	type CatalogCredentialFieldDTO,
	type CatalogEntryDTO,
	type ConnectorToolSummaryDTO,
} from 'api/ai-assistant/connectors.types';
import { resolveAssistantError } from 'container/AIAssistant/utils/resolveAssistantError';

export type ToolPolicyFilter = 'all' | ConnectorToolPolicyDTO;

const RESERVED_SLUGS = new Set(['signoz', 'shell', 'assistant']);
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
		resolveAssistantError(err, '').code ===
		ConnectorErrorCodeDTO.connectors_disabled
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
		case ConnectorStatusDTO.unreachable:
			return { label: 'Unreachable', color: 'danger' };
		case ConnectorStatusDTO.pending:
		default:
			return { label: 'Pending', color: 'secondary' };
	}
}

export function getPolicySourceLabel(source: ToolPolicySourceDTO): string {
	switch (source) {
		case ToolPolicySourceDTO.admin_override:
			return 'Admin override';
		case ToolPolicySourceDTO.catalog_default:
			return 'Catalog default';
		case ToolPolicySourceDTO.vendor_read_only_annotation:
			return 'Vendor read-only';
		case ToolPolicySourceDTO.default_ask:
		default:
			return 'Default ask';
	}
}

export function isToolReadOnly(
	annotations?: Record<string, unknown> | null,
): boolean {
	return annotations?.readOnlyHint === true;
}

export function filterConnectorTools(
	tools: ConnectorToolSummaryDTO[],
	search: string,
	policyFilter: ToolPolicyFilter,
): ConnectorToolSummaryDTO[] {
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
	if (slug.length > 40 || slug.includes('__') || RESERVED_SLUGS.has(slug)) {
		return false;
	}
	return SLUG_REGEX.test(slug);
}

export function getSiteLabel(
	entry: CatalogEntryDTO | undefined,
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
	switch (authMode) {
		case ConnectorAuthModeDTO.api_app_key:
			return 'API + Application Key';
		case ConnectorAuthModeDTO.bearer_token:
			return 'Bearer Token';
		default:
			return 'Unknown';
	}
}

export function areRequiredCredentialsFilled(
	fields: CatalogCredentialFieldDTO[],
	values: Record<string, string>,
): boolean {
	return fields.every((field) => {
		if (!field.required) {
			return true;
		}
		return (values[field.name] ?? '').trim().length > 0;
	});
}

export function collectTrimmedCredentials(
	fields: CatalogCredentialFieldDTO[],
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
