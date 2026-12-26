import { act, render, screen } from 'tests/test-utils';

import { navigate } from '../navigation';
import { useAppPathname } from '../useAppPathname';
import { useAppSearchParam } from '../useAppSearchParam';

const onRender = jest.fn();

function PathnameReader(): JSX.Element {
	const pathname = useAppPathname();
	onRender();
	return <span data-testid="value">{pathname}</span>;
}

function ParamReader(): JSX.Element {
	const value = useAppSearchParam('tab');
	onRender();
	return <span data-testid="value">{value}</span>;
}

describe('useAppPathname', () => {
	it('renders on a new pathname and not on a query-only change', async () => {
		// A stable element, so only the hook can render the reader.
		const reader = <PathnameReader />;
		render(reader, undefined, { initialRoute: '/logs' });
		onRender.mockClear();

		await act(async () => navigate('/logs?tab=a'));
		expect(onRender).not.toHaveBeenCalled();

		await act(async () => navigate('/traces'));
		expect(screen.getByTestId('value')).toHaveTextContent('/traces');
	});
});

describe('useAppSearchParam', () => {
	it('renders when its param changes and not for another one', async () => {
		const reader = <ParamReader />;
		render(reader, undefined, { initialRoute: '/logs?tab=a' });
		onRender.mockClear();

		await act(async () => navigate('/logs?tab=a&page=2'));
		expect(onRender).not.toHaveBeenCalled();

		await act(async () => navigate('/logs?tab=b&page=2'));
		expect(screen.getByTestId('value')).toHaveTextContent('b');
	});
});
