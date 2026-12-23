import { Popover } from '@signozhq/ui/popover';

import './SeeMore.styles.scss';

type SeeMoreProps = {
	children: JSX.Element[];
	initialCount?: number;
	moreLabel: string;
};

function SeeMore({
	children,
	initialCount = 2,
	moreLabel,
}: SeeMoreProps): JSX.Element {
	const remainingCount = children.length - initialCount;

	return (
		<>
			{children.slice(0, initialCount)}
			{remainingCount > 0 && (
				<Popover
					openOnHover
					side="top"
					align="center"
					nativeButton
					trigger={
						<button
							type="button"
							className="see-more-button"
						>{`+${remainingCount} ${moreLabel}`}</button>
					}
				>
					<div className="see-more-popover-content">
						{children.slice(initialCount)}
					</div>
				</Popover>
			)}
		</>
	);
}

SeeMore.defaultProps = {
	initialCount: 2,
};

export default SeeMore;
