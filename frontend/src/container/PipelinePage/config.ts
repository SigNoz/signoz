import DraggableTableRow from 'components/DraggableTableRow';

export const tableComponents = {
	body: {
		row: DraggableTableRow,
	},
};

/** Every DndProvider shares one manager, so each table needs its own type. */
export const PIPELINE_DRAG_TYPE = 'pipeline';
export const PROCESSOR_DRAG_TYPE = 'processor';
