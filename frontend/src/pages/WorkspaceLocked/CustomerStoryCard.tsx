import { Avatar } from '@signozhq/ui/avatar';
import Space from 'periscope/components/Space/Space';

import './customerStoryCard.styles.scss';

interface CustomerStoryCardProps {
	avatar: string;
	personName: string;
	role: string;
	message: string;
	link: string;
}

function CustomerStoryCard({
	avatar,
	personName,
	role,
	message,
	link,
}: CustomerStoryCardProps): JSX.Element {
	return (
		<a href={link} target="_blank" rel="noopener noreferrer">
			<div className="customer-story-card">
				<Space size="middle" direction="vertical">
					<div className="customer-story-card__meta">
						<div className="customer-story-card__avatar">
							<Avatar name={personName} size="md" color="secondary" src={avatar} />
						</div>
						<div>
							<div className="customer-story-card__name">{personName}</div>
							<div className="customer-story-card__role">{role}</div>
						</div>
					</div>
					{message}
				</Space>
			</div>
		</a>
	);
}

export default CustomerStoryCard;
