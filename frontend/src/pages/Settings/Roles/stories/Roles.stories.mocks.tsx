/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import ROUTES from 'constants/routes';
import { RoleListPermission } from 'lib/authz/hooks/useAuthZ/permissions/role.permissions';
import { rest } from 'msw';

import { grantsAll } from '@/storybook/access/access';
import { countControl } from '@/storybook/controls/controls';
import { defineStoryMocks } from '@/storybook/controls/defineStoryMocks';
import type { PageStoryArgs } from '@/storybook/runtime/resolveStory';

import {
	CUSTOM_ROLE_MAX,
	rolesListResponse,
} from '../../stories/__story_mockdata__/roles';

const LIST = 'Roles · list';

export const rolesMocks = defineStoryMocks({
	controls: {
		customRoles: countControl('Custom roles', {
			group: LIST,
			description:
				'Roles the org wrote itself. The three managed ones are always listed above them.',
			value: 4,
			max: CUSTOM_ROLE_MAX,
		}),
	},
	handlers: (values, response) => [
		rest.get(
			'http://localhost/api/v1/roles',
			response.json(() => rolesListResponse(values.customRoles)),
		),
	],
	config: () => ({ route: ROUTES.ROLES_SETTINGS }),
});

export type RolesArgs = PageStoryArgs<typeof rolesMocks>;

/** The listing table's page size, past which it shows its pagination. */
const ROLES_PAGE_SIZE = 20;

export const pagesRoles = (args: RolesArgs): boolean =>
	grantsAll(args, RoleListPermission) &&
	args.dataState === 'loaded' &&
	rolesListResponse(args.customRoles).data.length > ROLES_PAGE_SIZE;
