import type { Meta, StoryObj } from '@storybook/react-vite';
import { TypesUserListDSLKeyDTO } from 'api/generated/services/sigNoz.schemas';
import { withValues } from 'components/ListFilter/dsl/filterQuery';
import ROUTES from 'constants/routes';
import { MEMBERS_DEFAULT_QUERY } from 'container/MembersSettings/list.config';
import { UserApiStatus } from 'container/MembersSettings/utils';

import { storyMocks } from '@/storybook/controls/defineStoryMocks';
import type { PageStoryArgs } from '@/storybook/runtime/resolveStory';

import {
	membersMocks,
	queryRejected,
	usersLoadError,
} from './Members.stories.mocks';
import {
	confirmDeleteMember,
	confirmRevokeInvite,
	copyInviteLink,
	copyResetLink,
	deleteMemberToast,
	failResetLink,
	hoverMemberEmail,
	hoverRootUserRoles,
	openDeletedMember,
	openEditMember,
	openFirstMember,
	openInviteForm,
	openInviteRoles,
	openPendingMember,
	openRoleDropdown,
	openStatusChip,
	revokeInviteToast,
	saveMemberName,
	selectInviteRoles,
	sendInvitesToast,
	sendPartialInvitesToast,
} from './__story_mockdata__/members.play';

import SettingsPage from '../../Settings';

type MembersArgs = PageStoryArgs<typeof membersMocks>;

const pageStory = storyMocks(membersMocks, { layout: 'app' });

/**
 * Members, pending invites and deleted users, the role each holds, and the invite
 * link flow. The list is one page from the API at a time, narrowed by the filter
 * box and the status chip and sorted by the column headers.
 *
 * Route: `/settings/members`.
 */
const meta = {
	title: 'Pages/Settings/Members/Overview',
	tags: ['authz', 'play'],
	component: SettingsPage,
	...pageStory,
	parameters: { ...pageStory.parameters },
} satisfies Meta<MembersArgs>;

export default meta;

type Story = StoryObj<MembersArgs>;

/** One more than the twenty rows a page holds. */
const OVER_ONE_PAGE = 21;

/** The filters, sort and page live in the query string, so a story starts there. */
const at = (params: Record<string, string>): { signoz: { route: string } } => ({
	signoz: {
		route: `${ROUTES.MEMBERS_SETTINGS}?${new URLSearchParams(params).toString()}`,
	},
});

const onlyStatus = (status: UserApiStatus): { signoz: { route: string } } =>
	at({
		search: withValues(MEMBERS_DEFAULT_QUERY, TypesUserListDSLKeyDTO.status, [
			status,
		]),
	});

/**
 * Everyone with a seat in the workspace: who they are, whether they have taken
 * up their invite, and when they joined.
 */
export const Default: Story = {};

/** A workspace where everyone invited is still to sign in for the first time. */
export const AllPending: Story = {
	args: { active: 0, invited: 5, deleted: 0 },
};

/** Interaction: the status chip is open with its three choices. */
export const StatusChipOpen: Story = {
	play: openStatusChip,
};

/** The list narrowed to the invites nobody has taken up yet. */
export const PendingOnly: Story = {
	parameters: onlyStatus(UserApiStatus.PendingInvite),
};

/** The list narrowed to deleted members, whose rows are read-only. */
export const DeletedOnly: Story = {
	parameters: onlyStatus(UserApiStatus.Deleted),
};

/** Empty: a search that matches no member keeps the filters and offers to clear them. */
export const SearchNoResults: Story = {
	parameters: at({ search: 'no-such-member' }),
};

/** Sorted by the Name / Email header, A to Z. */
export const SortedByEmail: Story = {
	parameters: at({
		orderBy: JSON.stringify({ columnName: 'name', order: 'asc' }),
	}),
};

/** A filter the API rejects: the Invalid query state with the reason in place of the table. */
export const QueryRejected: Story = {
	// The deliberate 400 is the state under test.
	parameters: {
		...at({ search: "team = 'platform'" }),
		msw: { handlers: [queryRejected] },
		allowConsoleErrors: true,
	},
};

/** Error: the list request failed while the rest of the settings shell stays usable. */
export const LoadError: Story = {
	// The deliberate 500 is the state under test.
	parameters: {
		msw: { handlers: [usersLoadError] },
		allowConsoleErrors: true,
	},
};

/** Loading: the list has not answered yet. */
export const Loading: Story = {
	args: { dataState: 'loading' },
};

/** Empty: nobody has been invited to the workspace yet. */
export const Empty: Story = {
	args: { active: 0, invited: 0, deleted: 0 },
};

/** Interaction: a member's email in full, from its tooltip. */
export const EmailTooltip: Story = {
	play: hoverMemberEmail,
};

/** More members than one page holds, which is where the pager appears. */
export const Paginated: Story = {
	args: { active: OVER_ONE_PAGE },
};

/** A member opened up: the name and roles that can be changed from here. */
export const EditMember: Story = {
	play: openEditMember,
};

/**
 * A member who has not accepted yet, whose drawer carries the invite link and
 * the date it runs out.
 */
export const PendingInvite: Story = {
	play: openPendingMember,
};

/** The same member after the link that was mailed to them has run out. */
export const ExpiredInvite: Story = {
	args: { inviteToken: 'expired' },
	play: openPendingMember,
};

/** The drawer while the member's record is still loading. */
export const MemberLoading: Story = {
	args: { memberDetail: 'loading' },
	play: openFirstMember,
};

/** A deleted member opened up: name and roles locked, with no actions. */
export const DeletedMember: Story = {
	parameters: onlyStatus(UserApiStatus.Deleted),
	play: openDeletedMember,
};

/** The root user opened up: name and roles locked, with the reason on hover. */
export const RootUser: Story = {
	play: hoverRootUserRoles,
};

/** Interaction: deleting an active member is guarded by its confirmation dialog. */
export const DeleteMemberConfirm: Story = {
	play: confirmDeleteMember,
};

/** Interaction: revoking a pending invite uses its distinct confirmation copy. */
export const RevokeInviteConfirm: Story = {
	play: confirmRevokeInvite,
};

/**
 * The roles a member can be given. The dropdown opens off the inner combobox,
 * not the wrapper the click lands on first.
 */
export const AssignRoles: Story = {
	play: openRoleDropdown,
};

/** The form that mails seats out: an email and a role per row. */
export const InviteMembers: Story = {
	play: openInviteForm,
};

/** The invite form with the first row's roles dropdown open. */
export const InviteRolesOpen: Story = {
	play: openInviteRoles,
};

/** The invite form after three roles were picked on the first row. */
export const InviteRolesSelected: Story = {
	play: selectInviteRoles,
};

/**
 * Invites sent to every address: the toast confirming it. Set Sending invites
 * to `error` or `loading` to see the form instead.
 */
export const InvitesSentToast: Story = {
	play: sendInvitesToast,
};

/** One address refused out of two: the warning that some invites failed. */
export const InvitesPartiallyFailedToast: Story = {
	// The 409 for the refused address is the state under test.
	parameters: { allowConsoleErrors: true },
	play: sendPartialInvitesToast,
};

/**
 * A member's name changed and saved: the toast confirming it. Set Saving the
 * member to `error` or `loading` to see the drawer instead.
 */
export const MemberUpdatedToast: Story = {
	play: saveMemberName,
};

/**
 * A member deleted from the confirmation: the toast confirming it. Set Deleting
 * the member to `error` or `loading` to see the dialog instead.
 */
export const MemberDeletedToast: Story = {
	play: deleteMemberToast,
};

/**
 * A pending invite revoked from the confirmation: the toast confirming it. Set
 * Deleting the member to `error` or `loading` to see the dialog instead.
 */
export const InviteRevokedToast: Story = {
	play: revokeInviteToast,
};

/**
 * The generated password reset link copied from its dialog: the toast
 * confirming it.
 */
export const ResetLinkCopiedToast: Story = {
	play: copyResetLink,
};

/**
 * The invite link of a pending member copied from its dialog: the toast
 * confirming it.
 */
export const InviteLinkCopiedToast: Story = {
	play: copyInviteLink,
};

/**
 * A reset link request that answers without a token: the toast reporting the
 * failure. Set Generating a link to `success` for the dialog instead.
 */
export const ResetLinkFailedToast: Story = {
	args: { resetLink: 'no-token' },
	play: failResetLink,
};
