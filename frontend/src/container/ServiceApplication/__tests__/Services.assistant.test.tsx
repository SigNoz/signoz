import { KnownAssistantSurfaceDTO } from '@signozhq/noz-client';
import { snapshotAssistantContext } from 'container/AIAssistant/pageContext/store/usePageContextStore';
import type { IResourceAttribute } from 'hooks/useResourceAttribute/types';
import { encodeBase64 } from 'utils/base64';
import { render } from 'tests/test-utils';

import Services from '..';

jest.mock('container/ServiceApplication/ServiceTraces', () => ({
	__esModule: true,
	default: (): null => null,
}));
jest.mock('container/ServiceApplication/ServiceMetrics', () => ({
	__esModule: true,
	default: (): null => null,
}));

const PROD: IResourceAttribute[] = [
	{
		id: '1',
		tagKey: 'resource_deployment.environment',
		operator: 'IN',
		tagValue: ['prod'],
	},
];

describe('Services — assistant context', () => {
	it('adds the services table with the resource filter from the url', () => {
		render(<Services />, undefined, {
			initialRoute: `/services?resourceAttribute=${encodeBase64(JSON.stringify(PROD))}`,
		});

		expect(
			snapshotAssistantContext({
				surface: KnownAssistantSurfaceDTO.servicelist,
				activeViewPath: [],
			})?.state?.dataViews?.[0],
		).toStrictEqual({
			key: 'service_list',
			shape: 'table',
			filter: { expression: "deployment.environment in ['prod']" },
		});
	});
});
