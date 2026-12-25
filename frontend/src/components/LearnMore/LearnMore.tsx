import { Button } from '@signozhq/ui/button';
import { ArrowUpRight } from '@signozhq/icons';
import { openInNewTab } from 'utils/navigation';

type LearnMoreProps = {
	text?: string;
	url?: string;
	onClick?: () => void;
};

const DEFAULT_ON_CLICK = (): void => {};

function LearnMore({
	text = 'Learn more',
	url = '',
	onClick = DEFAULT_ON_CLICK,
}: LearnMoreProps): JSX.Element {
	const handleClick = (): void => {
		onClick?.();
		if (url) {
			openInNewTab(url);
		}
	};
	return (
		<Button
			variant="link"
			color="primary"
			size="md"
			suffix={<ArrowUpRight size={16} />}
			onClick={handleClick}
		>
			{text}
		</Button>
	);
}

export default LearnMore;
