import { Color } from '@signozhq/design-tokens';
import { Button } from '@signozhq/ui/button';
import { ORDERBY_FILTERS } from 'container/QueryBuilder/filters/OrderByFilter/config';
import { ArrowDown, ArrowUp, Ban } from '@signozhq/icons';

interface ShowButtonProps {
	isLoading: boolean;
	isDisabled: boolean;
	order: string;
	onClick: () => void;
}

function ShowButton({
	isLoading,
	isDisabled,
	order,
	onClick,
}: ShowButtonProps): JSX.Element {
	const getIcons = (): JSX.Element => {
		if (order === ORDERBY_FILTERS.ASC) {
			return isDisabled ? (
				<Ban size={14} style={{ color: Color.BG_VANILLA_400 }} />
			) : (
				<ArrowUp size={14} />
			);
		}
		return isDisabled ? (
			<Ban size={14} style={{ color: Color.BG_VANILLA_400 }} />
		) : (
			<ArrowDown size={14} />
		);
	};

	return (
		<div className="show-more-button">
			<Button
				variant="outlined"
				color="secondary"
				size="md"
				disabled={isLoading || isDisabled}
				disabledTooltip={undefined}
				loading={isLoading}
				onClick={onClick}
				prefix={getIcons()}
			>
				Load more
			</Button>
		</div>
	);
}

export default ShowButton;
