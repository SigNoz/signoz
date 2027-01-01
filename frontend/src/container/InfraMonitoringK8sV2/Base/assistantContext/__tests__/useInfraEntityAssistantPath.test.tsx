import type { ContextStateDTO } from '@signozhq/noz-client';
import { snapshot } from 'container/AIAssistant/pageContext/store/__tests__/pageContextTestUtils';
import {
	createCustomTimeRange,
	GlobalTimeProvider,
	NANO_SECOND_MULTIPLIER,
} from 'store/globalTime';
import type { GlobalTimeSelectedTime } from 'store/globalTime/types';
import { render } from 'tests/test-utils';

import {
	INFRA_MONITORING_ATTR_KEYS,
	InfraMonitoringEntity,
	VIEWS,
} from '../../../constants';
import { useInfraEntityAssistantPath } from '../useInfraEntityAssistantPath';

const OPENED_MS = 1795950000000;
const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;

function OpenDrawer(): null {
	useInfraEntityAssistantPath({
		category: InfraMonitoringEntity.NODES,
		attributes: { [INFRA_MONITORING_ATTR_KEYS.K8S_NODE_NAME]: 'node-1' },
		view: VIEWS.METRICS,
		dataView: undefined,
		initialExpression: '',
		isActive: true,
	});
	return null;
}

function sentTimeAfter20Minutes(
	initialTime: GlobalTimeSelectedTime,
): ContextStateDTO['time'] {
	render(
		<GlobalTimeProvider initialTime={initialTime}>
			<OpenDrawer />
		</GlobalTimeProvider>,
	);
	jest.setSystemTime(OPENED_MS + 20 * MINUTE_MS);
	return snapshot().activePaths?.[0].nodes.at(-1)?.state?.time;
}

describe('useInfraEntityAssistantPath', () => {
	beforeEach(() => {
		jest.useFakeTimers({ now: OPENED_MS });
	});

	afterEach(() => {
		jest.useRealTimers();
	});

	it('sends the window the drawer shows, not one recomputed at Send', () => {
		expect(sentTimeAfter20Minutes('1h')).toStrictEqual({
			mode: 'range',
			startMs: OPENED_MS - HOUR_MS,
			endMs: OPENED_MS,
			preset: '1h',
		});
	});

	it('sends a custom window without a preset', () => {
		expect(
			sentTimeAfter20Minutes(
				createCustomTimeRange(
					(OPENED_MS - HOUR_MS) * NANO_SECOND_MULTIPLIER,
					OPENED_MS * NANO_SECOND_MULTIPLIER,
				),
			),
		).toStrictEqual({
			mode: 'range',
			startMs: OPENED_MS - HOUR_MS,
			endMs: OPENED_MS,
		});
	});
});
