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
		it('hides the Slack title and text when templates are on', async () => {
			render(<ChannelForm channelId="3" onDone={jest.fn()} />, undefined, {
				appContextOverrides: { featureFlags: withTemplateFlag(true) },
			});

			await screen.findByTestId('slack-channel-textbox-field');
			expect(screen.queryByTestId('title-textarea')).not.toBeInTheDocument();
			expect(screen.queryByTestId('description-textarea')).not.toBeInTheDocument();
			expect(screen.getByTestId('title-link-textbox-field')).toBeInTheDocument();
		});

		it('shows the Slack title and text when templates are off', async () => {
			render(<ChannelForm channelId="3" onDone={jest.fn()} />, undefined, {
				appContextOverrides: { featureFlags: withTemplateFlag(false) },
			});

			const title = await screen.findByTestId('title-textarea');
			expect(title).toBeEnabled();
			expect(screen.getByTestId('description-textarea')).toBeEnabled();
		});
	});
});
