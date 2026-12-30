import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
} from 'tests/test-utils';

import ROUTES from 'constants/routes';
import { readUrl } from 'lib/urlParams/url';
import { safeNavigateMock } from '__tests__/safeNavigateMock';

import {
	readAuditFormatting,
	seedAuditFormatting,
} from '../../__tests__/auditFormatting';
import { OptionsMenu } from '../OptionsMenu';

async function openMenu(
	user: ReturnType<typeof userEvent.setup>,
	initialRoute?: string,
): Promise<void> {
	render(<OptionsMenu />, undefined, { initialRoute });
	await user.click(screen.getByTestId('periscope-btn-format-options'));
	await screen.findByTestId('format-options-menu');
}

beforeEach(() => {
	localStorage.clear();
	seedAuditFormatting({ format: 'table', maxLines: 1 });
});

describe('OptionsMenu', () => {
	it('offers the Raw, Default and Column formats', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);

		await openMenu(user);

		expect(screen.getByTestId('format-option-raw')).toHaveTextContent('Raw');
		expect(screen.getByTestId('format-option-list')).toHaveTextContent('Default');
		expect(screen.getByTestId('format-option-table')).toHaveTextContent('Column');
	});

	it('marks the stored format as selected', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		seedAuditFormatting({ format: 'raw' });

		await openMenu(user);

		expect(screen.getByTestId('format-option-raw')).toContainElement(
			screen.getByTestId('format-check-icon'),
		);
	});

	it.each([
		['raw', 'raw'],
		['list', 'list'],
		['table', 'table'],
	] as const)(
		'stores the %s format when it is chosen',
		async (key, expected) => {
			const user = userEvent.setup(NO_DELAY_USER_EVENT);
			seedAuditFormatting({ format: key === 'table' ? 'raw' : 'table' });
			await openMenu(user);

			await user.click(screen.getByTestId(`format-option-${key}`));

			expect(readAuditFormatting().format).toBe(expected);
		},
	);

	it('raises the max lines per row', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		await openMenu(user);

		await user.click(screen.getByTestId('max-lines-more'));
		await user.click(screen.getByTestId('max-lines-more'));

		expect(readAuditFormatting().maxLines).toBe(3);
	});

	it('lowers the max lines per row but not below one', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		seedAuditFormatting({ format: 'table', maxLines: 2 });
		await openMenu(user);

		await user.click(screen.getByTestId('max-lines-fewer'));
		await user.click(screen.getByTestId('max-lines-fewer'));

		expect(readAuditFormatting().maxLines).toBe(1);
	});

	it('offers to edit columns in the Column format', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);

		await openMenu(user);

		expect(screen.getByTestId('periscope-btn-edit-columns')).toBeInTheDocument();
	});

	it('keeps the linked columns in the URL when the format changes', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		localStorage.clear();
		const linkedColumn = {
			name: 'http.route',
			fieldContext: 'attribute',
			fieldDataType: 'string',
		};
		const options = encodeURIComponent(
			JSON.stringify({ selectColumns: [linkedColumn], format: 'table' }),
		);
		await openMenu(user, `${ROUTES.AUDIT_LOGS}?options=${options}`);

		await user.click(screen.getByTestId('format-option-raw'));

		const lastUrl = safeNavigateMock.mock.lastCall?.[0] as string;
		const { query, fragment } = readUrl(new URL(lastUrl, 'http://localhost'));
		const urlOptions = JSON.parse(fragment.get('options') || '{}');
		expect(query.has('options')).toBe(false);
		expect(urlOptions.format).toBe('raw');
		expect(urlOptions.selectColumns).toContainEqual(
			expect.objectContaining({ name: 'http.route' }),
		);
	});
});
