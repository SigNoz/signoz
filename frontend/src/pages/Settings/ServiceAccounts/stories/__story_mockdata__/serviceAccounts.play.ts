/**
 * AI-owned. Generated and maintained by the `signoz-page-story` skill.
 * Do not hand-edit: regenerate instead.
 */

import { expect, screen, userEvent, waitFor, within } from 'storybook/test';

import type { PageStoryArgs } from '@/storybook/runtime/resolveStory';

import {
	canAddKey,
	canRevokeKey,
	canUpdateKey,
	listsActiveAccounts,
	opensKeysTab,
	type serviceAccountsMocks,
} from '../ServiceAccounts.stories.mocks';

interface PlayContext {
	args: PageStoryArgs<typeof serviceAccountsMocks>;
}

/** The table fetches before it renders a row, which outlasts the 1s default. */
const untilLoaded = { timeout: 15_000 };

const enabledButton = (locate: () => HTMLElement): Promise<HTMLElement> =>
	waitFor(async () => {
		const button = locate();

		await expect(button).not.toHaveAttribute('aria-disabled', 'true');
		await expect(button).toBeEnabled();

		return button;
	}, untilLoaded);

// The box and chips are read-only until the list and its permission check answer.
const editableSearch = (): Promise<HTMLElement> =>
	waitFor(() => {
		const content = screen
			.getByTestId('sa-list-search')
			.querySelector<HTMLElement>('.cm-content');
		if (!content || content.getAttribute('contenteditable') !== 'true') {
			throw new Error('the search box is still read-only');
		}
		return content;
	}, untilLoaded);

export const openStatusChip = async (): Promise<void> => {
	await editableSearch();
	await userEvent.click(
		within(screen.getByTestId('sa-filter-status')).getByRole('combobox'),
	);
	await screen.findByTitle('Deleted', undefined, untilLoaded);
};

// antd renders a tag's × aria-hidden.
const tagRemove = { name: 'close', hidden: true } as const;

export const removeStatusTag = async (): Promise<void> => {
	await editableSearch();
	const filter = screen.getByTestId('sa-filter-status');
	await userEvent.click(
		await within(filter).findByRole('img', tagRemove, untilLoaded),
	);
	await waitFor(() =>
		expect(within(filter).queryByRole('img', tagRemove)).not.toBeInTheDocument(),
	);
};

export const openSearchSuggestions = async (): Promise<void> => {
	await userEvent.click(await editableSearch());
	await screen.findByText('status', undefined, untilLoaded);
};

export const assignRoles = async (): Promise<void> => {
	await userEvent.click(
		await screen.findByTestId('sa-roles-select', undefined, untilLoaded),
	);
	await screen.findByTestId(
		'sa-roles-select-item-role-oncall-responder',
		undefined,
		untilLoaded,
	);
};

export const saveFailed = async (): Promise<void> => {
	await userEvent.type(
		await screen.findByDisplayValue('ci-pipeline', undefined, untilLoaded),
		'-v2',
	);
	await userEvent.click(await screen.findByText(/save changes/i));
	await screen.findByText(/name update/i, undefined, untilLoaded);
};

export const keysSecondPage = async (): Promise<void> => {
	const pagination = await waitFor(() => {
		const rendered = document.querySelector('.sa-drawer__keys-pagination');
		if (!rendered) {
			throw new Error('the keys pagination has not rendered yet');
		}
		return rendered as HTMLElement;
	}, untilLoaded);

	await userEvent.click(within(pagination).getByTitle('2'));
	await screen.findByText('archive-exporter', undefined, untilLoaded);
};

export const keyCreated = async (): Promise<void> => {
	await userEvent.type(
		await screen.findByPlaceholderText(/enter key name/i, undefined, untilLoaded),
		'release-signer',
	);
	await userEvent.click(await screen.findByText(/create key/i));
	await screen.findByText(
		/only time it will be displayed/i,
		undefined,
		untilLoaded,
	);
};

export const editKeyThenRevokeConfirm = async (): Promise<void> => {
	// The control is rendered disabled until its permission check answers, and a
	// click on a disabled button is dropped without an error.
	const revoke = await waitFor(async () => {
		const button = screen.getByRole('button', { name: 'Revoke Key' });

		await expect(button).not.toHaveAttribute('aria-disabled', 'true');

		return button;
	}, untilLoaded);

	await userEvent.click(revoke);
	await screen.findByRole(
		'dialog',
		{ name: /revoke production-writer/i },
		untilLoaded,
	);
};

export const accountUpdatedToast = async ({
	args,
}: PlayContext): Promise<void> => {
	await userEvent.type(
		await screen.findByDisplayValue('ci-pipeline', undefined, untilLoaded),
		'-v2',
	);
	await userEvent.click(await screen.findByText(/save changes/i));
	if (args.saveOutcome === 'succeeds') {
		await waitFor(() =>
			expect(
				screen.getByText(/service account updated successfully/i),
			).toBeVisible(),
		);
	}
};

export const accountCreatedToast = async ({
	args,
}: PlayContext): Promise<void> => {
	await userEvent.type(
		await screen.findByTestId(
			'create-sa-name-input-field',
			undefined,
			untilLoaded,
		),
		'release-signer',
	);
	await userEvent.click(
		await enabledButton(() => screen.getByTestId('create-sa-submit-btn')),
	);
	if (args.accountCreate === 'success') {
		await waitFor(() =>
			expect(
				screen.getByText(/service account created successfully/i),
			).toBeVisible(),
		);
	}
};

export const accountDeletedToast = async ({
	args,
}: PlayContext): Promise<void> => {
	await userEvent.click(
		await enabledButton(() => screen.getByTestId('confirm-delete-btn')),
	);
	if (args.accountDelete === 'success') {
		await waitFor(() =>
			expect(screen.getByText(/service account deleted/i)).toBeVisible(),
		);
	}
};

export const keyUpdatedToast = async ({ args }: PlayContext): Promise<void> => {
	await userEvent.type(
		await screen.findByPlaceholderText(/enter key name/i, undefined, untilLoaded),
		'-rotated',
	);
	await userEvent.click(
		await enabledButton(() =>
			within(screen.getByTestId('edit-key-modal')).getByRole('button', {
				name: 'Save Changes',
			}),
		),
	);
	if (args.keyUpdate === 'success') {
		await waitFor(() =>
			expect(screen.getByText(/key updated successfully/i)).toBeVisible(),
		);
	}
};

export const keyRevokedFromEditToast = async ({
	args,
}: PlayContext): Promise<void> => {
	await userEvent.click(
		await enabledButton(() => screen.getByRole('button', { name: 'Revoke Key' })),
	);
	const dialog = await screen.findByRole(
		'dialog',
		{ name: /revoke production-writer/i },
		untilLoaded,
	);

	await userEvent.click(
		await enabledButton(() =>
			within(dialog).getByRole('button', { name: 'Revoke Key' }),
		),
	);
	if (args.keyRevoke === 'success') {
		await waitFor(() =>
			expect(screen.getByText(/key revoked successfully/i)).toBeVisible(),
		);
	}
};

export const keyRevokedToast = async ({ args }: PlayContext): Promise<void> => {
	await userEvent.click(
		await enabledButton(() => screen.getByRole('button', { name: 'Revoke Key' })),
	);
	if (args.keyRevoke === 'success') {
		await waitFor(() =>
			expect(screen.getByText(/key revoked successfully/i)).toBeVisible(),
		);
	}
};

export const keyCopiedToast = async (): Promise<void> => {
	await userEvent.type(
		await screen.findByPlaceholderText(/enter key name/i, undefined, untilLoaded),
		'release-signer',
	);
	await userEvent.click(await screen.findByText(/create key/i));
	// The copy button is the one beside the new key, which may have no name.
	const key = await screen.findByText(/^sk-/, undefined, untilLoaded);

	await userEvent.click(
		within(key.parentElement as HTMLElement).getByRole('button'),
	);
	await screen.findByText(/key copied to clipboard/i);
};

const ACCOUNT = 'service-account-0';

const findVisibleTooltip = (text: string): Promise<void> =>
	waitFor(
		() =>
			expect(
				screen
					.getAllByRole('tooltip')
					.find((tip) => tip.textContent?.includes(text)),
			).toBeVisible(),
		untilLoaded,
	);

const findVisible = (selector: string): Promise<void> =>
	waitFor(
		() => expect(document.querySelector<HTMLElement>(selector)).toBeVisible(),
		untilLoaded,
	);

export const hoverAccountEmail = async ({
	args,
}: PlayContext): Promise<void> => {
	if (!listsActiveAccounts(args)) {
		return;
	}
	const [row] = await screen.findAllByTestId(/^sa-row-/, undefined, untilLoaded);
	const email = within(row).getByText(/@service\./);

	await userEvent.hover(email);
	await findVisibleTooltip(email.textContent ?? '');
};

export const hoverRevokeKey = async ({ args }: PlayContext): Promise<void> => {
	if (
		!opensKeysTab(args, ACCOUNT) ||
		args.keys === 0 ||
		!canRevokeKey(args, ACCOUNT, 'factor-api-key-0')
	) {
		return;
	}
	const revoke = await enabledButton(
		() => screen.getAllByRole('button', { name: 'Revoke Key' })[0],
	);

	await userEvent.hover(revoke);
	await findVisibleTooltip('Revoke Key');
};

export const pickNewKeyExpiry = async ({
	args,
}: PlayContext): Promise<void> => {
	if (!opensKeysTab(args, ACCOUNT) || !canAddKey(args, ACCOUNT)) {
		return;
	}
	await userEvent.click(
		await screen.findByText('Set Expiration Date', undefined, untilLoaded),
	);
	await userEvent.click(
		await waitFor(
			() => document.getElementById('expiry-date') as HTMLElement,
			untilLoaded,
		),
	);
	await findVisible('.add-key-modal-datepicker-popup');
};

/** The third key is the first one dated in the future. */
const DATED_KEY = 'factor-api-key-2';

export const pickKeyExpiry = async ({ args }: PlayContext): Promise<void> => {
	if (
		!opensKeysTab(args, ACCOUNT) ||
		args.keys < 3 ||
		!canUpdateKey(args, DATED_KEY)
	) {
		return;
	}
	const picker = await waitFor(() => {
		const input = document.getElementById('edit-key-datepicker');
		if (!input || input.hasAttribute('disabled')) {
			throw new Error('the expiry picker is not editable yet');
		}
		return input;
	}, untilLoaded);

	await userEvent.click(picker);
	await findVisible('.edit-key-modal-datepicker-popup');
};
