import { useCallback, useMemo, useState } from 'react';
import { AUTHZ_LOADING_TOOLTIP } from 'lib/authz/components/constants';
import { formatDeniedMessage } from 'lib/authz/components/formatDeniedMessage';
import type { BrandedPermission } from 'lib/authz/hooks/useAuthZ/types';
import { useAuthZ } from 'lib/authz/hooks/useAuthZ/useAuthZ';
import { useAppContext } from 'providers/App/App';

import {
	type LinkAccess,
	LinkAccessState,
	type UseLinkPickerAccessArgs,
	type UseLinkPickerAccessReturn,
} from './types';

const NO_CHECKS: BrandedPermission[] = [];
const NO_IDS: string[] = [];
const ALLOWED: LinkAccess = { state: LinkAccessState.Allowed };
const PENDING: LinkAccess = {
	state: LinkAccessState.Pending,
	reason: AUTHZ_LOADING_TOOLTIP,
};

/**
 * Access to each option of a picker that links items to an owner, such as
 * channels to a routing policy. A linked item, and the owner's `detach`, are
 * asked up front, since a tag can be removed without opening the picker; every
 * other item, and the owner's `attach`, once the picker opens. A failed request fails open for its
 * own checks only.
 */
export function useLinkPickerAccess({
	owner,
	ownerChecks = NO_CHECKS,
	linkedIds,
	exemptIds = NO_IDS,
	optionIds,
	buildItemPermissions,
}: UseLinkPickerAccessArgs): UseLinkPickerAccessReturn {
	const { user } = useAppContext();
	const [hasPickerOpened, setHasPickerOpened] = useState(false);

	const exempt = useMemo(() => new Set(exemptIds), [exemptIds]);
	const checkedLinkedIds = useMemo(
		() => linkedIds.filter((id) => !exempt.has(id)),
		[linkedIds, exempt],
	);
	const linked = useMemo(() => new Set(checkedLinkedIds), [checkedLinkedIds]);

	const requiredFor = useCallback(
		(id: string): BrandedPermission[] => {
			const verb = linked.has(id) ? 'detach' : 'attach';
			const item = buildItemPermissions(id)[verb];
			return owner ? [owner[verb], item] : [item];
		},
		[linked, owner, buildItemPermissions],
	);

	const upfrontChecks = useMemo(
		() => [
			...ownerChecks,
			...(owner && checkedLinkedIds.length > 0 ? [owner.detach] : []),
			...checkedLinkedIds.map((id) => buildItemPermissions(id).detach),
		],
		[ownerChecks, owner, checkedLinkedIds, buildItemPermissions],
	);
	const pickerChecks = useMemo(() => {
		const unlinked = optionIds.filter((id) => !linked.has(id) && !exempt.has(id));
		return [
			...(owner && unlinked.length > 0 ? [owner.attach] : []),
			...unlinked.map((id) => buildItemPermissions(id).attach),
		];
	}, [optionIds, linked, exempt, owner, buildItemPermissions]);
	const upfrontSet = useMemo(() => new Set(upfrontChecks), [upfrontChecks]);

	const upfront = useAuthZ(upfrontChecks, {
		enabled: upfrontChecks.length > 0,
	});
	const picker = useAuthZ(pickerChecks, {
		enabled: hasPickerOpened && pickerChecks.length > 0,
	});

	const results = useMemo(
		() => ({ ...upfront.permissions, ...picker.permissions }),
		[upfront.permissions, picker.permissions],
	);

	const getAccess = useCallback(
		(id: string): LinkAccess => {
			if (exempt.has(id)) {
				return ALLOWED;
			}

			const required = requiredFor(id).filter(
				(permission) =>
					!(upfrontSet.has(permission) ? upfront.error : picker.error),
			);
			// A check reports loading only once its fetch starts, a render after the
			// picker opens; a missing result keeps the option from flashing enabled.
			if (required.some((permission) => !results[permission])) {
				return PENDING;
			}

			const denied = required.filter(
				(permission) => !results[permission].isGranted,
			);
			return denied.length > 0
				? {
						state: LinkAccessState.Denied,
						reason: formatDeniedMessage(denied, user.id),
					}
				: ALLOWED;
		},
		[
			exempt,
			requiredFor,
			upfrontSet,
			upfront.error,
			picker.error,
			results,
			user.id,
		],
	);

	const onPickerVisibleChange = useCallback((open: boolean): void => {
		if (open) {
			setHasPickerOpened(true);
		}
	}, []);

	const { isLoading: isUpfrontLoading, isGranted: isUpfrontGranted } = upfront;
	const isOwnerDenied = useCallback(
		(permission: BrandedPermission): boolean =>
			!isUpfrontLoading && !upfront.error && !isUpfrontGranted(permission),
		[isUpfrontLoading, upfront.error, isUpfrontGranted],
	);

	return { getAccess, onPickerVisibleChange, isOwnerDenied };
}
