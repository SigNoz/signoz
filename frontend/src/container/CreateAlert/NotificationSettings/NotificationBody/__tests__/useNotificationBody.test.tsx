import type { ReactNode } from 'react';
import {
	CreateAlertProvider,
	useCreateAlertState,
} from 'container/CreateAlert/context';
import { INITIAL_CREATE_ALERT_STATE } from 'container/CreateAlert/context/constants';
import {
	NOTIFICATION_TEMPLATE_SEEDS,
	resetMockNotificationTemplates,
} from 'mocks-server/__mockdata__/notificationTemplates';
import { act, AllTheProviders, renderHook, waitFor } from 'tests/test-utils';
import { AlertTypes } from 'types/api/alerts/alertTypes';

import useNotificationBody from '../useNotificationBody';

const bodyOf = (id: string): string => {
	const template = NOTIFICATION_TEMPLATE_SEEDS.find((seed) => seed.id === id);
	if (!template) {
		throw new Error(`no seed ${id}`);
	}
	return template.body;
};

const METRICS_BODY = bodyOf('default-metrics');
const LOGS_BODY = bodyOf('default-logs');

const renderBody = (savedBody?: string) =>
	renderHook(
		() => ({ body: useNotificationBody(), context: useCreateAlertState() }),
		{
			wrapper: ({ children }: { children?: ReactNode }): JSX.Element => (
				<AllTheProviders>
					<CreateAlertProvider
						initialAlertType={AlertTypes.METRICS_BASED_ALERT}
						isEditMode
						ruleId="r1"
						initialAlertState={{
							...INITIAL_CREATE_ALERT_STATE,
							notificationSettings: {
								...INITIAL_CREATE_ALERT_STATE.notificationSettings,
								notificationBody: savedBody,
							},
						}}
					>
						{children}
					</CreateAlertProvider>
				</AllTheProviders>
			),
		},
	);

type Rendered = ReturnType<typeof renderBody>['result'];

const editBody = (result: Rendered, payload: string): void =>
	act(() =>
		result.current.context.setNotificationSettings({
			type: 'SET_NOTIFICATION_BODY',
			payload,
		}),
	);

const switchToLogs = (result: Rendered): void =>
	act(() => result.current.context.setAlertType(AlertTypes.LOGS_BASED_ALERT));

const untilTemplatesLoad = (): Promise<void> =>
	new Promise((resolve) => {
		setTimeout(resolve, 50);
	});

describe('useNotificationBody', () => {
	beforeEach(() => resetMockNotificationTemplates());

	it("is the signal's default until there is a body", async () => {
		const { result } = renderBody();

		await waitFor(() => expect(result.current.body).toBe(METRICS_BODY));
	});

	it('keeps the saved body', async () => {
		const { result } = renderBody('Saved body');
		await act(untilTemplatesLoad);

		expect(result.current.body).toBe('Saved body');
	});

	it('stays empty once the user clears it', async () => {
		const { result } = renderBody('Saved body');

		editBody(result, '');
		await act(untilTemplatesLoad);

		expect(result.current.body).toBe('');
	});

	it('follows the signal while the default is untouched', async () => {
		const { result } = renderBody();
		await waitFor(() => expect(result.current.body).toBe(METRICS_BODY));

		switchToLogs(result);

		await waitFor(() => expect(result.current.body).toBe(LOGS_BODY));
	});

	it('keeps an edited body when the signal switches', async () => {
		const { result } = renderBody();
		await waitFor(() => expect(result.current.body).toBe(METRICS_BODY));

		editBody(result, 'My message');
		switchToLogs(result);
		await act(untilTemplatesLoad);

		expect(result.current.context.alertType).toBe(AlertTypes.LOGS_BASED_ALERT);
		expect(result.current.body).toBe('My message');
	});
});
