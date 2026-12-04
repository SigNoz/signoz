import { useEffect } from 'react';
import { TelemetrytypesSourceDTO } from 'api/generated/services/sigNoz.schemas';
import { initialQueriesMap } from 'constants/queryBuilder';
import { useQueryBuilder } from 'hooks/queryBuilder/useQueryBuilder';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
	within,
} from 'tests/test-utils';

import { LogsSourceSelect } from '../LogsSourceSelect/LogsSourceSelect';

const FILTER = "service.name = 'checkout'";

function SourceSelectProbe(): JSX.Element {
	const { currentQuery, handleSetQueryData } = useQueryBuilder();
	const query = currentQuery.builder.queryData[0];

	useEffect(() => {
		handleSetQueryData(0, {
			...initialQueriesMap.logs.builder.queryData[0],
			queryName: 'A',
			filter: { expression: FILTER },
		});
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	return (
		<>
			<LogsSourceSelect query={query} index={0} />
			<span data-testid="query-source">{query.source ?? ''}</span>
			<span data-testid="query-filter">{query.filter?.expression ?? ''}</span>
			<span data-testid="query-name">{query.queryName}</span>
		</>
	);
}

type User = ReturnType<typeof userEvent.setup>;

async function pickSource(user: User, label: string): Promise<void> {
	await user.click(
		within(screen.getByTestId('logs-source-selector-0')).getByRole('combobox'),
	);
	const options = await screen.findAllByText(label);
	await user.click(options[options.length - 1]);
}

describe('LogsSourceSelect', () => {
	it('switches the query to the audit source and resets it', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		render(<SourceSelectProbe />);
		await expect(screen.findByTestId('query-filter')).resolves.toHaveTextContent(
			FILTER,
		);

		await pickSource(user, 'Audit');

		expect(screen.getByTestId('query-source')).toHaveTextContent(
			TelemetrytypesSourceDTO.audit,
		);
		expect(screen.getByTestId('query-filter')).toBeEmptyDOMElement();
		expect(screen.getByTestId('query-name')).toHaveTextContent('A');
		expect(screen.getByTestId('logs-source-selector-0')).toHaveTextContent(
			'Audit',
		);
	});

	it('switches back to the logs source', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		render(<SourceSelectProbe />);
		await pickSource(user, 'Audit');

		await pickSource(user, 'Logs');

		expect(screen.getByTestId('query-source')).toBeEmptyDOMElement();
		expect(screen.getByTestId('logs-source-selector-0')).toHaveTextContent(
			'Logs',
		);
	});
});
