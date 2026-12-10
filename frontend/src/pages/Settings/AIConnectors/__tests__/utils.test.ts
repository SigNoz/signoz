import { ConnectorAuthModeDTO } from '@signozhq/noz-client';

import { getAuthModeLabel } from '../utils';

describe('getAuthModeLabel', () => {
	it('labels the auth modes added in noz-client 1.15.0', () => {
		expect(getAuthModeLabel(ConnectorAuthModeDTO.custom_headers)).toBe(
			'Custom Headers',
		);
		expect(getAuthModeLabel(ConnectorAuthModeDTO.oauth2)).toBe('OAuth 2.0');
		expect(getAuthModeLabel(ConnectorAuthModeDTO.none)).toBe('No authentication');
	});
});
