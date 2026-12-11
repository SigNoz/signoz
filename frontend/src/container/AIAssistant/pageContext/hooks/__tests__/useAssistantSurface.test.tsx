import { KnownAssistantSurfaceDTO } from '@signozhq/noz-client';
import { render, screen } from 'tests/test-utils';

import { useAssistantContext } from '../useAssistantContext';
import { useAssistantSurface } from '../useAssistantSurface';

function LiveLogs({ isLiveMode }: { isLiveMode: boolean }): null {
	useAssistantContext({ isLiveMode });
	return null;
}

function SurfaceProbe(): JSX.Element {
	return <span data-testid="surface">{useAssistantSurface() ?? 'none'}</span>;
}

function LogsScreen({
	isLiveMode,
	mounted = true,
}: {
	isLiveMode: boolean;
	mounted?: boolean;
}): JSX.Element {
	return (
		<>
			{mounted && <LiveLogs isLiveMode={isLiveMode} />}
			<SurfaceProbe />
		</>
	);
}

describe('useAssistantSurface', () => {
	it('follows live mode on the logs explorer, and drops it when the screen goes', () => {
		const { rerender } = render(<LogsScreen isLiveMode />, undefined, {
			initialRoute: '/logs/logs-explorer',
		});

		expect(screen.getByTestId('surface')).toHaveTextContent(
			KnownAssistantSurfaceDTO.loglive,
		);

		rerender(<LogsScreen isLiveMode={false} />);
		expect(screen.getByTestId('surface')).toHaveTextContent(
			KnownAssistantSurfaceDTO.logexplorer,
		);

		rerender(<LogsScreen isLiveMode />);
		rerender(<LogsScreen isLiveMode mounted={false} />);
		expect(screen.getByTestId('surface')).toHaveTextContent(
			KnownAssistantSurfaceDTO.logexplorer,
		);
	});

	it('reads the URL query', () => {
		render(<SurfaceProbe />, undefined, {
			initialRoute: '/alerts?tab=TriggeredAlerts',
		});

		expect(screen.getByTestId('surface')).toHaveTextContent(
			KnownAssistantSurfaceDTO.alerttriggered,
		);
	});
});
