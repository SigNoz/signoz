import { Breadcrumb } from '@signozhq/ui/breadcrumb';
import { Divider } from '@signozhq/ui/divider';

import styles from './AlertBreadcrumb.module.scss';
import BreadcrumbItem, { BreadcrumbItemConfig } from './BreadcrumbItem';

export interface AlertBreadcrumbProps {
	items: BreadcrumbItemConfig[];
	className?: string;
	showDivider?: boolean;
	testId?: string;
}

function AlertBreadcrumb({
	items,
	className,
	showDivider = true,
	testId,
}: AlertBreadcrumbProps): JSX.Element {
	const breadcrumbItems = items.map((item) => ({
		title: <BreadcrumbItem {...item} />,
	}));

	return (
		<>
			<div className={`${styles.breadcrumb} ${className || ''}`}>
				<Breadcrumb items={breadcrumbItems} testId={testId} />
			</div>
			{showDivider && <Divider spacing="10px 16px" />}
		</>
	);
}

export default AlertBreadcrumb;
