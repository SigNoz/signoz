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
		it('disables the Slack title and text when templates are on', async () => {
			render(<ChannelForm channelId="3" onDone={jest.fn()} />, undefined, {
				appContextOverrides: { featureFlags: withTemplateFlag(true) },
			});

			const title = await screen.findByTestId('title-textarea');
			expect(title).toBeDisabled();
			expect(screen.getByTestId('description-textarea')).toBeDisabled();
			expect(screen.getByTestId('template-lock-title')).toBeInTheDocument();
			expect(screen.getByTestId('slack-channel-textbox-field')).toBeEnabled();
		});

		it('keeps the Slack title and text editable when templates are off', async () => {
			render(<ChannelForm channelId="3" onDone={jest.fn()} />, undefined, {
				appContextOverrides: { featureFlags: withTemplateFlag(false) },
			});

			const title = await screen.findByTestId('title-textarea');
			expect(title).toBeEnabled();
			expect(screen.getByTestId('description-textarea')).toBeEnabled();
			expect(screen.queryByTestId('template-lock-title')).not.toBeInTheDocument();
		});
	});
});
