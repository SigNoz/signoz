import getByErrorType from 'api/errors/getByErrorTypeAndService';
import getById from 'api/errors/getById';
import { render, screen } from 'tests/test-utils';

import ErrorDetails from '../index';

jest.mock('api/errors/getByErrorTypeAndService');
jest.mock('api/errors/getById');
jest.mock('container/ErrorDetails', () => ({
	__esModule: true,
	default: ({ idPayload }: { idPayload: { errorId: string } }): JSX.Element => (
		<div data-testid="detail">{idPayload.errorId}</div>
	),
}));

const answer = (errorId: string): unknown => ({
	statusCode: 200,
	error: null,
	message: 'success',
	payload: { errorId },
});

describe('ErrorDetails', () => {
	beforeEach(() => {
		(getByErrorType as jest.Mock).mockResolvedValue(answer('from-group'));
	});

	it('shows the latest event of a group when the url has no event id', async () => {
		render(<ErrorDetails />, undefined, {
			initialRoute: '/error-detail?groupId=group-1&timestamp=1',
		});

		await expect(screen.findByTestId('detail')).resolves.toHaveTextContent(
			'from-group',
		);
		expect(getById).not.toHaveBeenCalled();
	});
});
