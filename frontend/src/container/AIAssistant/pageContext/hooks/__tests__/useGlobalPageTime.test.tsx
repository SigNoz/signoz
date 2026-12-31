import { KnownAssistantSurfaceDTO } from '@signozhq/noz-client';
import { GlobalTimeProvider } from 'store/globalTime';
import { defaultGlobalTimeStore } from 'store/globalTime/globalTimeStore';
import { render } from 'tests/test-utils';

import { snapshotAssistantContext } from '../../store/usePageContextStore';
import { useGlobalPageTime } from '../useGlobalPageTime';

const initialTimeState = defaultGlobalTimeStore.getState();

function GlobalPageTime(): null {
	useGlobalPageTime(true);
	return null;
}

describe('useGlobalPageTime', () => {
	beforeEach(() => {
		defaultGlobalTimeStore.setState({ selectedTime: '1h' });
	});

	afterEach(() => {
		defaultGlobalTimeStore.setState(initialTimeState, true);
	});

	it('sends the time of the enclosing time provider, not the global one', () => {
		render(
			<GlobalTimeProvider initialTime="15m">
				<GlobalPageTime />
			</GlobalTimeProvider>,
		);

		const time = snapshotAssistantContext({
			surface: KnownAssistantSurfaceDTO.servicelist,
			activeViewPath: [],
		})?.state?.time;
		expect(time).toMatchObject({ mode: 'range', preset: '15m' });
	});
});
