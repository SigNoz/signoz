import { setupAuthzAdmin } from 'lib/authz/utils/authz-test-utils';
import { server } from 'mocks-server/server';
import { render, screen } from 'tests/test-utils';

import ChannelForm from '../components/ChannelForm/ChannelForm';
import { withTemplateFlag } from './renderChannels';

describe('ChannelForm', () => {
	beforeEach(() => {
		window.history.replaceState({}, '', '/');
		server.use(setupAuthzAdmin());
	});

	afterEach(() => {
		jest.restoreAllMocks();
		server.resetHandlers();
	});

	it('prefills the channel it was opened on', async () => {
		render(<ChannelForm channelId="3" onDone={jest.fn()} />);

		const name = await screen.findByTestId('channel-name-textbox-field');
		expect(name).toHaveValue('Dummy-Channel');

		expect(screen.getByTestId('webhook-url-textbox-field')).toHaveValue(
			'https://hooks.slack.com/services/dummy',
		);
	});

	describe('template fields', () => {
		const SLACK_TEMPLATE_FIELDS = [
			'title-textarea',
			'title-link-textbox',
			'description-textarea',
			'slack-color-textbox',
			'slack-pretext-textbox',
			'slack-fallback-textbox',
			'slack-footer-textbox',
		];

		it('hides the Slack message and attachment text when templates are on', async () => {
			render(<ChannelForm channelId="3" onDone={jest.fn()} />, undefined, {
				appContextOverrides: { featureFlags: withTemplateFlag(true) },
			});

			await screen.findByTestId('slack-channel-textbox-field');
			SLACK_TEMPLATE_FIELDS.forEach((testId) =>
				expect(screen.queryByTestId(testId)).not.toBeInTheDocument(),
			);
			expect(screen.queryByText('Message')).not.toBeInTheDocument();
		});

		it('shows the Slack message and attachment text when templates are off', async () => {
			render(<ChannelForm channelId="3" onDone={jest.fn()} />, undefined, {
				appContextOverrides: { featureFlags: withTemplateFlag(false) },
			});

			await screen.findByTestId('title-textarea');
			SLACK_TEMPLATE_FIELDS.forEach((testId) =>
				expect(screen.getByTestId(testId)).toBeInTheDocument(),
			);
		});
	});
});
