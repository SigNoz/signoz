import {
	ArrowDown,
	ArrowLeft,
	ArrowRight,
	ArrowUp,
	Loader,
	RefreshCw,
} from '@signozhq/icons';

import type { DropdownStatusProps } from '../types';

interface DropdownFooterProps {
	status: DropdownStatusProps;
	isScrolledToBottom: boolean;
	/** Whether left and right move too, among the chips. */
	hasHorizontalKeys?: boolean;
}

/** One line under the options: what is loading, failed or missing, else the keys. */
function DropdownFooter({
	status,
	isScrolledToBottom,
	hasHorizontalKeys = false,
}: DropdownFooterProps): JSX.Element {
	const {
		loading = false,
		waitingMessage,
		errorMessage,
		noDataMessage,
		onRetry,
		showRetryButton = true,
		showIncompleteDataMessage = false,
	} = status;

	const renderContent = (): JSX.Element => {
		if (loading || waitingMessage) {
			const message = loading ? 'Refreshing values...' : waitingMessage;
			return (
				<div className="navigation-loading" data-testid="navigation-loading">
					<div className="navigation-icons">
						<Loader size="md" className="animate-spin" />
					</div>
					<div className="navigation-text" title={message}>
						{message}
					</div>
				</div>
			);
		}

		if (errorMessage) {
			return (
				<div className="navigation-error" data-testid="navigation-error">
					<div className="navigation-text">{errorMessage}</div>
					{onRetry && showRetryButton && (
						<button
							type="button"
							className="navigation-icons retry-button"
							aria-label="Retry"
							data-testid="retry-button"
							onClick={onRetry}
						>
							<RefreshCw size="md" />
						</button>
					)}
				</div>
			);
		}

		if (showIncompleteDataMessage && isScrolledToBottom) {
			return (
				<div className="navigation-text-incomplete">
					Don&apos;t see the value? Use search
				</div>
			);
		}

		if (noDataMessage) {
			return <div className="navigation-text">{noDataMessage}</div>;
		}

		return (
			<section className="navigate">
				<ArrowDown size={8} className="icons" />
				<ArrowUp size={8} className="icons" />
				{hasHorizontalKeys && (
					<>
						<ArrowLeft size={8} className="icons" />
						<ArrowRight size={8} className="icons" />
					</>
				)}
				<span className="keyboard-text">to navigate</span>
			</section>
		);
	};

	return (
		<div
			className="navigation-footer"
			role="note"
			data-testid="navigation-footer"
		>
			{renderContent()}
		</div>
	);
}

export default DropdownFooter;
