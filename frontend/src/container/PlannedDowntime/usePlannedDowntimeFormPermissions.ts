import { type ReactNode, useCallback, useMemo } from 'react';
import type { AlertmanagertypesPlannedMaintenanceDTO } from 'api/generated/services/sigNoz.schemas';
import {
	buildPlannedMaintenanceAttachPermission,
	buildPlannedMaintenanceDetachPermission,
	buildPlannedMaintenanceUpdatePermission,
} from 'lib/authz/hooks/useAuthZ/permissions/planned-maintenance.permissions';
import {
	buildRuleAttachPermission,
	buildRuleDetachPermission,
	RuleListChecks,
	RuleListPermission,
} from 'lib/authz/hooks/useAuthZ/permissions/rule.permissions';
import type { AuthZSelectOption } from 'lib/authz/components/AuthZSelect/types';
import {
	deniedReason,
	deniedTooltip,
} from 'lib/authz/components/deniedTooltip';
import { formatDeniedMessage } from 'lib/authz/components/formatDeniedMessage';
import type { BrandedPermission } from 'lib/authz/hooks/useAuthZ/types';
import { useAuthZ } from 'lib/authz/hooks/useAuthZ/useAuthZ';
import {
	type LinkPermissions,
	LinkAccessState,
} from 'lib/authz/hooks/useLinkPickerAccess/types';
import { useLinkPickerAccess } from 'lib/authz/hooks/useLinkPickerAccess/useLinkPickerAccess';
import { useAppContext } from 'providers/App/App';

import { getDowntimeSaveChecks } from './downtimeSaveChecks';
import type { DowntimeAlertOption } from './types';

interface UsePlannedDowntimeFormPermissionsArgs {
	initialValues: Partial<AlertmanagertypesPlannedMaintenanceDTO>;
	isEditMode: boolean;
	alertOptions: DowntimeAlertOption[];
	isAllRules: boolean;
	selectedRules: DowntimeAlertOption[];
}

export interface UsePlannedDowntimeFormPermissionsReturn {
	/** Editing a schedule the user may not update. */
	isReadOnly: boolean;
	/** The denial a read-only control shows; set whenever editing, so a control keeps its tooltip. */
	readOnlyReason?: ReactNode;
	saveChecks: BrandedPermission[];
	/** The rule picker's options, each disabled with the reason when locked. */
	ruleOptions: AuthZSelectOption[];
	/** Why a selected rule's tag cannot be removed; undefined when it can. */
	getRuleLockReason: (ruleId: string) => ReactNode;
	/** The `rule:list` denial, shown in place of an empty picker. */
	ruleListDenial?: string;
	/** Starts the `attach` checks on unsilenced rules once the picker opens. */
	onPickerVisibleChange: (open: boolean) => void;
}

const toIds = (options: DowntimeAlertOption[]): string[] =>
	options
		.map((option) => option.value)
		.filter((value) => value !== undefined && value !== null)
		.map(String);

const buildRulePermissions = (id: string): LinkPermissions => ({
	attach: buildRuleAttachPermission(id),
	detach: buildRuleDetachPermission(id),
});

/**
 * The schedule's own verbs when editing, and per rule `detach` if the schedule
 * silences it, `attach` if not. Save is checked by its own button against
 * `saveChecks`.
 */
export function usePlannedDowntimeFormPermissions({
	initialValues,
	isEditMode,
	alertOptions,
	isAllRules,
	selectedRules,
}: UsePlannedDowntimeFormPermissionsArgs): UsePlannedDowntimeFormPermissionsReturn {
	const { user } = useAppContext();
	const scheduleId = isEditMode ? initialValues.id : undefined;

	const storedIds = useMemo(
		() => (scheduleId ? (initialValues.alertIds ?? []) : []),
		[scheduleId, initialValues.alertIds],
	);
	const incomingIds = useMemo(() => {
		if (isAllRules) {
			return [];
		}
		const picked = toIds(selectedRules);
		return picked.length > 0 ? picked : undefined;
	}, [isAllRules, selectedRules]);
	const optionIds = useMemo(() => toIds(alertOptions), [alertOptions]);

	const update = useMemo(
		() =>
			scheduleId ? buildPlannedMaintenanceUpdatePermission(scheduleId) : undefined,
		[scheduleId],
	);
	const owner = useMemo(
		() =>
			scheduleId
				? {
						attach: buildPlannedMaintenanceAttachPermission(scheduleId),
						detach: buildPlannedMaintenanceDetachPermission(scheduleId),
					}
				: undefined,
		[scheduleId],
	);
	const ownerChecks = useMemo(() => (update ? [update] : []), [update]);

	const { getAccess, onPickerVisibleChange, isOwnerDenied } =
		useLinkPickerAccess({
			owner,
			ownerChecks,
			linkedIds: storedIds,
			optionIds,
			buildItemPermissions: buildRulePermissions,
		});

	const saveChecks = useMemo(
		() =>
			getDowntimeSaveChecks({
				scheduleId,
				storedAlertIds: storedIds,
				incomingAlertIds: incomingIds,
			}),
		[scheduleId, storedIds, incomingIds],
	);

	const ruleOptions = useMemo(
		() =>
			alertOptions.map((option): AuthZSelectOption => ({
				...getAccess(String(option.value)),
				value: String(option.value),
				label:
					typeof option.label === 'string' ? option.label : String(option.value),
				testId: `downtime-rule-option-${option.value}`,
			})),
		[alertOptions, getAccess],
	);

	const getRuleLockReason = useCallback(
		(ruleId: string): ReactNode => {
			const access = getAccess(ruleId);
			if (access.state === LinkAccessState.Allowed) {
				return undefined;
			}
			return access.state === LinkAccessState.Denied
				? deniedReason(access.reason)
				: access.reason;
		},
		[getAccess],
	);

	const ruleList = useAuthZ(RuleListChecks);
	const isRuleListDenied =
		!ruleList.isLoading &&
		!ruleList.error &&
		!ruleList.isGranted(RuleListPermission);

	const readOnlyReason = useMemo(
		() => (update ? deniedTooltip([update], user.id) : undefined),
		[update, user.id],
	);

	return {
		isReadOnly: !!update && isOwnerDenied(update),
		readOnlyReason,
		saveChecks,
		ruleOptions,
		getRuleLockReason,
		ruleListDenial: isRuleListDenied
			? formatDeniedMessage(RuleListChecks, user.id)
			: undefined,
		onPickerVisibleChange,
	};
}
