import { RuletypesAlertTypeDTO } from 'api/generated/services/sigNoz.schemas';
import {
	NOTIFICATION_TEMPLATE_SEEDS,
	resetMockNotificationTemplates,
} from 'pages/AlertList/NotificationTemplates/mocks';
import { AllTheProviders, renderHook, waitFor } from 'tests/test-utils';

import useDefaultTemplateBody from '../useDefaultTemplateBody';

const METRICS_DEFAULT = NOTIFICATION_TEMPLATE_SEEDS.find(
	({ id }) => id === 'default-metrics',
);

const renderDefault = (
	value: string,
	onChange: jest.Mock,
): ReturnType<typeof renderHook<void, { value: string }>> =>
	renderHook(
		({ value: body }) =>
			useDefaultTemplateBody({
				alertType: RuletypesAlertTypeDTO.METRIC_BASED_ALERT,
				value: body,
				onChange,
			}),
		{ initialProps: { value }, wrapper: AllTheProviders },
	);

describe('useDefaultTemplateBody', () => {
	beforeEach(() => resetMockNotificationTemplates());

	it("fills an empty body with the signal's default", async () => {
		const onChange = jest.fn();
		renderDefault('', onChange);

		await waitFor(() =>
			expect(onChange).toHaveBeenCalledWith(METRICS_DEFAULT?.body),
		);
	});

	it('leaves a saved body the user cleared empty', async () => {
		const onChange = jest.fn();
		const { rerender } = renderDefault('Saved body', onChange);

		rerender({ value: '' });

		// Let the default query answer before checking nothing was filled in.
		await new Promise((resolve) => {
			setTimeout(resolve, 50);
		});
		expect(onChange).not.toHaveBeenCalled();
	});
});
