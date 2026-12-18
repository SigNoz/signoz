import { Button } from '@signozhq/ui/button';
import { Popover, usePopoverHandle } from '@signozhq/ui/popover';
import { Typography } from '@signozhq/ui/typography';
import { Fullscreen } from '@signozhq/icons';

import styles from '../Events.module.scss';

import popoverStyles from './AttributeWithExpandablePopover.module.scss';

interface AttributeWithExpandablePopoverProps {
	attributeKey: string;
	attributeValue: string;
	onExpand: (title: string, content: string) => void;
}

function AttributeWithExpandablePopover({
	attributeKey,
	attributeValue,
	onExpand,
}: AttributeWithExpandablePopoverProps): JSX.Element {
	const preview = usePopoverHandle();

	return (
		<div className={styles.attributeContainer} key={attributeKey}>
			<Typography
				variant="paragraph"
				size="base"
				weight="regular"
				color="secondary"
				as="p"
				textOverflow="ellipsis"
			>
				{attributeKey}
			</Typography>

			<div className={styles.wrapper}>
				<Popover.Trigger handle={preview} preview nativeButton={false}>
					<Typography
						variant="paragraph"
						size="base"
						weight="regular"
						color="main"
						as="p"
						textOverflow="hidden"
					>
						{attributeValue}
					</Typography>
				</Popover.Trigger>
			</div>

			<Popover
				handle={preview}
				side="top"
				align="end"
				maxWidth="50vw"
				testId="span-event-attribute-preview"
			>
				<div className={popoverStyles.popover}>
					<pre className={popoverStyles.preview}>{attributeValue}</pre>
					<div className={popoverStyles.actions}>
						<Button
							variant="solid"
							color="primary"
							size="sm"
							prefix={<Fullscreen size={14} />}
							testId="span-event-attribute-expand"
							onClick={(): void => {
								preview.close();
								onExpand(attributeKey, attributeValue);
							}}
						>
							Expand
						</Button>
					</div>
				</div>
			</Popover>
		</div>
	);
}

export default AttributeWithExpandablePopover;
