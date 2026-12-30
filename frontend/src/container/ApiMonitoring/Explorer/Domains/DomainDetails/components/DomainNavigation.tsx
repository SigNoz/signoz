import { ArrowDown, ArrowUp } from '@signozhq/icons';
import { Button } from '@signozhq/ui/button';

interface DomainNavigationProps {
	isFirst: boolean;
	isLast: boolean;
	onPrevious: () => void;
	onNext: () => void;
}

function DomainNavigation({
	isFirst,
	isLast,
	onPrevious,
	onNext,
}: DomainNavigationProps): JSX.Element {
	return (
		<>
			<Button
				size="sm"
				variant="outlined"
				color="secondary"
				icon
				aria-label="Previous domain"
				disabled={isFirst}
				disabledTooltip="This is the first domain"
				onClick={onPrevious}
				testId="domain-details-previous"
			>
				<ArrowUp />
			</Button>
			<Button
				size="sm"
				variant="outlined"
				color="secondary"
				icon
				aria-label="Next domain"
				disabled={isLast}
				disabledTooltip="This is the last domain"
				onClick={onNext}
				testId="domain-details-next"
			>
				<ArrowDown />
			</Button>
		</>
	);
}

export default DomainNavigation;
