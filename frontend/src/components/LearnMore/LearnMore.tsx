import { Button } from '@signozhq/ui/button';
import { ArrowUpRight } from '@signozhq/icons';
import { openInNewTab } from 'utils/navigation';

type LearnMoreProps = {
	text?: string;
	url?: string;
	onClick?: () => void;
};

function LearnMore({ text, url, onClick }: LearnMoreProps): JSX.Element {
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

LearnMore.defaultProps = {
	text: 'Learn more',
	url: '',
	onClick: (): void => {},
};

export default LearnMore;
