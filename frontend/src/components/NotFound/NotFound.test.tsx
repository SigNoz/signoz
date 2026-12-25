import { render } from '@testing-library/react';
import { TestRouter } from 'tests/router';

import NotFound from './index';

describe('Not Found page test', () => {
	it('should render Not Found page without errors', () => {
		const { asFragment } = render(
			<TestRouter>
				<NotFound />
			</TestRouter>,
		);
		expect(asFragment()).toMatchSnapshot();
	});
});
