import { handleContactSupport } from 'container/Integrations/utils';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
} from 'tests/test-utils';

import InvalidQueryState from '../InvalidQueryState';

jest.mock('container/Integrations/utils', () => ({
	handleContactSupport: jest.fn(),
}));

describe('InvalidQueryState', () => {
	it('shows the backend message without its prefix and with quoted hints', () => {
		render(
			<InvalidQueryState
				errorMessage="invalid filter query: unknown field `nme`"
				testIdPrefix="list"
			/>,
		);

		expect(screen.getByTestId('list-invalid-query-title')).toHaveTextContent(
			'Invalid query',
		);
		expect(screen.getByTestId('list-invalid-query-detail')).toHaveTextContent(
			/^unknown field "nme"$/,
		);
	});

	it('falls back to a syntax hint without a message', () => {
		render(<InvalidQueryState testIdPrefix="list" />);

		expect(screen.getByTestId('list-invalid-query-detail')).toHaveTextContent(
			'Please review the syntax and try again.',
		);
	});

	it('runs the callback, then opens cloud support', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onContactSupport = jest.fn() as jest.MockedFunction<() => void>;
		render(
			<InvalidQueryState
				errorMessage="bad"
				testIdPrefix="list"
				onContactSupport={onContactSupport}
			/>,
		);

		await user.click(screen.getByTestId('list-contact-support'));

		expect(onContactSupport).toHaveBeenCalledTimes(1);
		expect(jest.mocked(handleContactSupport)).toHaveBeenCalledWith(true);
	});

	it('opens self-hosted support without a cloud license', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		render(
			<InvalidQueryState errorMessage="bad" testIdPrefix="list" />,
			undefined,
			{
				appContextOverrides: { activeLicense: null },
			},
		);

		await user.click(screen.getByTestId('list-contact-support'));

		expect(jest.mocked(handleContactSupport)).toHaveBeenCalledWith(false);
	});
});
