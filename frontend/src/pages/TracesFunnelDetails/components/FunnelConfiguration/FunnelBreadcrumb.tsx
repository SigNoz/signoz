import { AppLink } from 'lib/router/AppLink';
import { Breadcrumb } from '@signozhq/ui/breadcrumb';
import ROUTES from 'constants/routes';

import './FunnelBreadcrumb.styles.scss';

interface FunnelBreadcrumbProps {
	funnelName: string;
}

function FunnelBreadcrumb({ funnelName }: FunnelBreadcrumbProps): JSX.Element {
	const breadcrumbItems = [
		{
			title: (
				<AppLink to={ROUTES.TRACES_FUNNELS}>
					<span className="funnel-breadcrumb__link">
						<span className="funnel-breadcrumb__title">All funnels</span>
					</span>
				</AppLink>
			),
		},
		{
			title: <div className="funnel-breadcrumb__title">{funnelName}</div>,
		},
	];

	return (
		<div className="funnel-breadcrumb">
			<Breadcrumb items={breadcrumbItems} />
		</div>
	);
}

export default FunnelBreadcrumb;
