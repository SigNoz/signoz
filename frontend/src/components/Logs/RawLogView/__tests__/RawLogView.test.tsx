import ROUTES from 'constants/routes';
import { FontSize } from 'container/OptionsMenu/types';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
} from 'tests/test-utils';
import { IField } from 'types/api/logs/fields';

import { buildLog } from '../../__tests__/buildLog';
import RawLogView from '..';

jest.mock('react-use', () => ({
	...jest.requireActual('react-use'),
	useCopyToClipboard: (): [unknown, jest.Mock] => [null, jest.fn()],
}));

const field = (name: string): IField => ({ name, type: '', dataType: '' });
const bodyField = [field('body')];

function renderRow(
	props: Partial<React.ComponentProps<typeof RawLogView>> = {},
	route: string = ROUTES.LOGS_EXPLORER,
): void {
	render(
		<RawLogView
			data={buildLog()}
			linesPerRow={1}
			fontSize={FontSize.SMALL}
			selectedFields={bodyField}
			{...props}
		/>,
		undefined,
		{ initialRoute: route },
	);
}

describe('RawLogView action buttons', () => {
	it('shows copy link and context on the Logs Explorer route', () => {
		renderRow();

		expect(screen.getByTestId('log-line-copy-link')).toBeInTheDocument();
		expect(screen.getByTestId('log-line-show-context')).toBeInTheDocument();
	});

	it('hides the buttons off the Logs Explorer route', () => {
		renderRow({}, ROUTES.AUDIT_LOGS);

		expect(screen.queryByTestId('log-line-copy-link')).not.toBeInTheDocument();
		expect(screen.queryByTestId('log-line-show-context')).not.toBeInTheDocument();
	});

	it('hides the buttons for a read-only row on the Logs Explorer route', () => {
		renderRow({ isReadOnly: true });

		expect(screen.queryByTestId('log-line-copy-link')).not.toBeInTheDocument();
		expect(screen.queryByTestId('log-line-show-context')).not.toBeInTheDocument();
	});
});

describe('RawLogView content', () => {
	it('renders the body', () => {
		renderRow({ data: buildLog({ body: 'created dashboard' }) });

		expect(screen.getByTestId('logs-raw-row-log-1')).toHaveTextContent(
			'created dashboard',
		);
	});

	it('reads selected fields from the log by default', () => {
		renderRow({
			data: buildLog({ severity_text: 'NOTICE' }),
			selectedFields: [field('severity_text'), field('body')],
		});

		expect(screen.getByTestId('logs-raw-row-log-1')).toHaveTextContent('NOTICE');
	});
});

describe('RawLogView row click', () => {
	it('opens the log on click', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onSetActiveLog = jest.fn() as jest.MockedFunction<
			NonNullable<React.ComponentProps<typeof RawLogView>['onSetActiveLog']>
		>;
		const data = buildLog();
		renderRow({ data, onSetActiveLog });

		await user.click(screen.getByTestId('logs-raw-row-log-1'));

		expect(onSetActiveLog).toHaveBeenCalledWith(data);
	});

	it('clears the active log when the active row is clicked', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		const onClearActiveLog = jest.fn() as jest.MockedFunction<() => void>;
		const onSetActiveLog = jest.fn() as jest.MockedFunction<
			NonNullable<React.ComponentProps<typeof RawLogView>['onSetActiveLog']>
		>;
		renderRow({ isActiveLog: true, onClearActiveLog, onSetActiveLog });

		await user.click(screen.getByTestId('logs-raw-row-log-1'));

		expect(onClearActiveLog).toHaveBeenCalledTimes(1);
		expect(onSetActiveLog).not.toHaveBeenCalled();
	});
});
