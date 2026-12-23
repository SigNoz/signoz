import { rest, server } from 'mocks-server/server';
import {
	NO_DELAY_USER_EVENT,
	render,
	screen,
	userEvent,
	waitFor,
} from 'tests/test-utils';

import ApplyLicenseForm from './ApplyLicenseForm';

describe('ApplyLicenseForm', () => {
	it('activates the typed key and refetches the license', async () => {
		const onActivate = jest.fn();
		const licenseRefetch = jest.fn();
		server.use(
			rest.post('*/api/v4/licenses', async (req, res, ctx) => {
				onActivate(await req.json());
				return res(ctx.status(201));
			}),
		);
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		render(<ApplyLicenseForm licenseRefetch={licenseRefetch} />);

		await user.type(screen.getByRole('textbox'), 'test-license');
		await user.click(screen.getByRole('button', { name: 'button_apply' }));

		await waitFor(() => expect(licenseRefetch).toHaveBeenCalledTimes(1));
		expect(onActivate).toHaveBeenCalledWith({ key: 'test-license' });
	});

	it('says the key is missing once it is cleared', async () => {
		const user = userEvent.setup(NO_DELAY_USER_EVENT);
		render(<ApplyLicenseForm licenseRefetch={jest.fn()} />);

		await user.type(screen.getByRole('textbox'), 'a');
		await user.clear(screen.getByRole('textbox'));

		await expect(screen.findByRole('alert')).resolves.toHaveTextContent(
			'Missing License Key',
		);
	});
});
