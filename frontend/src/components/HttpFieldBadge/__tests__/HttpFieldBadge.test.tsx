import { render, screen } from 'tests/test-utils';

import HttpFieldBadge from '../HttpFieldBadge';

describe('HttpFieldBadge', () => {
	it.each([
		['200', 'success'],
		['301', 'primary'],
		['404', 'warning'],
		['500', 'danger'],
	])('colors status code %s as %s', (value, color) => {
		render(<HttpFieldBadge name="response_status_code" value={value} />);

		const badge = screen.getByTestId('response_status_code');
		expect(badge).toHaveTextContent(value);
		expect(badge).toHaveAttribute('data-color', color);
	});

	it.each([
		'responseStatusCode',
		'http.status_code',
		'http.response.status_code',
	])('treats %s as a status code', (name) => {
		render(<HttpFieldBadge name={name} value="200" />);

		expect(screen.getByTestId(name)).toHaveAttribute('data-color', 'success');
	});

	it.each(['http_method', 'httpMethod', 'http.method', 'http.request.method'])(
		'keeps %s neutral whatever its value',
		(name) => {
			render(<HttpFieldBadge name={name} value="DELETE" />);

			const badge = screen.getByTestId(name);
			expect(badge).toHaveTextContent('DELETE');
			expect(badge).toHaveAttribute('data-color', 'secondary');
		},
	);

	it.each(['0', 'unset'])(
		'shows an unusable status code %s as a neutral badge',
		(value) => {
			render(<HttpFieldBadge name="response_status_code" value={value} />);

			const badge = screen.getByTestId('response_status_code');
			expect(badge).toHaveTextContent(value);
			expect(badge).toHaveAttribute('data-color', 'secondary');
		},
	);
});
