interface VirtualTableSpacerProps {
	height: number;
}

/** Holds the scroll height of the rows that are not rendered. */
function VirtualTableSpacer({
	height,
}: VirtualTableSpacerProps): JSX.Element | null {
	if (height <= 0) {
		return null;
	}

	return (
		<tr aria-hidden="true">
			<td
				aria-hidden="true"
				style={{ height, padding: 0, border: 0 }}
				data-table-spacer
			/>
		</tr>
	);
}

export default VirtualTableSpacer;
