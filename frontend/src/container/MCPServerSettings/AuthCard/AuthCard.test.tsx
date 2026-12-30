import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
} from 'tests/test-utils';

import AuthCard from './AuthCard';

const mockOnCopyInstanceUrl = jest.fn();
const mockOnCreateServiceAccount = jest.fn();

const defaultProps = {
	instanceUrl: 'http://localhost',
	onCopyInstanceUrl: mockOnCopyInstanceUrl,
	onCreateServiceAccount: mockOnCreateServiceAccount,
};

describe('AuthCard', () => {
	afterEach(() => {
		jest.clearAllMocks();
	});

	it('renders the instance URL', () => {
		render(<AuthCard {...defaultProps} isAdmin />);

		expect(screen.getByTestId('mcp-instance-url')).toHaveTextContent(
			'http://localhost',
		);
	});

	it('shows admins how to add a key to a service account', () => {
		render(<AuthCard {...defaultProps} isAdmin />);

		expect(screen.getByTestId('mcp-create-sa')).toHaveTextContent(
			'Create service account',
		);
		expect(screen.getByTestId('mcp-service-account')).toHaveTextContent(
			/Assign a role.*Save Changes.*Keys → Add Key/,
		);
		expect(screen.queryByTestId('mcp-key-help')).not.toBeInTheDocument();
	});

	it('calls onCopyInstanceUrl when copy button is clicked', async () => {
		const user = userEvent.setup();

		render(<AuthCard {...defaultProps} isAdmin />);

		await user.click(
			screen.getByRole('button', { name: 'Copy SigNoz workspace URL' }),
		);

		expect(mockOnCopyInstanceUrl).toHaveBeenCalledTimes(1);
	});

	it('calls onCreateServiceAccount when admin clicks the CTA', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);

		render(<AuthCard {...defaultProps} isAdmin />);

		await user.click(screen.getByTestId('mcp-create-sa'));

		expect(mockOnCreateServiceAccount).toHaveBeenCalledTimes(1);
	});

	it('shows URL for non-admin (all roles can fetch instance URL)', () => {
		render(<AuthCard {...defaultProps} isAdmin={false} />);

		expect(screen.getByTestId('mcp-instance-url')).toHaveTextContent(
			'http://localhost',
		);
	});

	describe('isLoadingInstanceUrl', () => {
		it('shows a skeleton and hides the URL while loading', () => {
			render(<AuthCard {...defaultProps} isAdmin isLoadingInstanceUrl />);

			expect(screen.queryByTestId('mcp-instance-url')).not.toBeInTheDocument();
			expect(screen.getByTestId('mcp-instance-url-skeleton')).toBeInTheDocument();
		});

		it('does not render the copy button while loading', () => {
			render(<AuthCard {...defaultProps} isAdmin isLoadingInstanceUrl />);

			expect(
				screen.queryByRole('button', { name: 'Copy SigNoz workspace URL' }),
			).not.toBeInTheDocument();
		});

		it('shows the URL and copy button once loading is done', () => {
			render(<AuthCard {...defaultProps} isAdmin isLoadingInstanceUrl={false} />);

			expect(screen.getByTestId('mcp-instance-url')).toHaveTextContent(
				'http://localhost',
			);
			expect(
				screen.getByRole('button', { name: 'Copy SigNoz workspace URL' }),
			).toBeInTheDocument();
		});
	});
});
