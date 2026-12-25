import { useQueries } from '@tanstack/react-query';
import { render, screen } from 'tests/test-utils';

import RetentionControls from '../RetentionControls';

jest.mock('@tanstack/react-query', () => ({
	...jest.requireActual('@tanstack/react-query'),
	useQueries: jest.fn(),
}));

const baseQueryResult = {
	isError: false,
	isLoading: false,
	isFetching: false,
	isSuccess: true,
	data: undefined,
	error: null,
	refetch: jest.fn(),
};

describe('RetentionControls', () => {
	it('renders fallback message when logs query fails with a non-APIError', () => {
		(useQueries as jest.Mock).mockReturnValue([
			{ ...baseQueryResult },
			{ ...baseQueryResult },
			{
				...baseQueryResult,
				isError: true,
				isSuccess: false,
				error: new TypeError(
					"Cannot read properties of undefined (reading 'code')",
				),
			},
			{ ...baseQueryResult },
		]);

		render(<RetentionControls />);

		expect(screen.getByText('something_went_wrong')).toBeInTheDocument();
	});
});
