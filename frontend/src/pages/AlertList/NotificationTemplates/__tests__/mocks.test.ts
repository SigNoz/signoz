import { RuletypesAlertTypeDTO } from 'api/generated/services/sigNoz.schemas';
import setLocalStorageKey from 'api/browser/localstorage/set';
import { LOCALSTORAGE } from 'constants/localStorage';

import {
	createMockNotificationTemplate,
	listMockNotificationTemplates,
	NOTIFICATION_TEMPLATE_SEEDS,
	resetMockNotificationTemplates,
} from '../mocks';

describe('notification template mocks', () => {
	beforeEach(() => resetMockNotificationTemplates());

	it('lists a template another tab saved', async () => {
		const [fromOtherTab] = NOTIFICATION_TEMPLATE_SEEDS;
		setLocalStorageKey(
			LOCALSTORAGE.NOTIFICATION_TEMPLATES_MOCK,
			JSON.stringify([fromOtherTab]),
		);

		const { data } = await listMockNotificationTemplates();

		expect(data.map(({ id }) => id)).toStrictEqual([fromOtherTab.id]);
	});

	it('keeps a created template for the next tab', async () => {
		const {
			data: { id },
		} = await createMockNotificationTemplate(
			{
				name: 'Disk full',
				description: '',
				body: 'x',
				alertType: RuletypesAlertTypeDTO.METRIC_BASED_ALERT,
				isDefault: false,
			},
			'ops@acme.io',
		);

		const saved = JSON.parse(
			localStorage.getItem(LOCALSTORAGE.NOTIFICATION_TEMPLATES_MOCK) ?? '[]',
		) as { id: string }[];
		expect(saved[0].id).toBe(id);
	});
});
