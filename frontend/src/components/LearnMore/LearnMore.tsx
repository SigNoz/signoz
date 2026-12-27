import { Color } from '@signozhq/design-tokens';
import { Button } from 'antd';
import { ArrowUpRight } from '@signozhq/icons';
import { openInNewTab } from 'utils/navigation';

import './LearnMore.styles.scss';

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
		<Button type="link" className="learn-more" onClick={handleClick}>
			<div className="learn-more__text">{text}</div>
			<ArrowUpRight size={16} color={Color.BG_ROBIN_400} />
		</Button>
	);
}

export default LearnMore;
