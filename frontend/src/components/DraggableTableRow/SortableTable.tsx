import {
	closestCenter,
	CollisionDetection,
	DndContext,
	DragEndEvent,
	KeyboardSensor,
	PointerSensor,
	pointerWithin,
	useSensor,
	useSensors,
} from '@dnd-kit/core';
import { restrictToVerticalAxis } from '@dnd-kit/modifiers';
import {
	SortableContext,
	SortingStrategy,
	sortableKeyboardCoordinates,
} from '@dnd-kit/sortable';

// A pointer drop counts only on the row under the cursor. Keyboard drags have no pointer.
const collisionDetection: CollisionDetection = (args) =>
	args.pointerCoordinates ? pointerWithin(args) : closestCenter(args);

// Rows stay put until the move is confirmed, only the dragged one moves
const keepRowsInPlace: SortingStrategy = () => null;

interface SortableTableProps {
	rowKeys: string[];
	disabled: boolean;
	onMove: (from: number, to: number) => void;
	children: React.ReactNode;
}

function SortableTable({
	rowKeys,
	disabled,
	onMove,
	children,
}: SortableTableProps): JSX.Element {
	const sensors = useSensors(
		useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
		useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
	);

	const handleDragEnd = ({ active, over }: DragEndEvent): void => {
		if (!over || active.id === over.id) {
			return;
		}
		const from = rowKeys.indexOf(String(active.id));
		const to = rowKeys.indexOf(String(over.id));
		if (from !== -1 && to !== -1) {
			onMove(from, to);
		}
	};

	return (
		<DndContext
			sensors={sensors}
			collisionDetection={collisionDetection}
			modifiers={[restrictToVerticalAxis]}
			onDragEnd={handleDragEnd}
			// keeps its live region out of the cell that holds a nested table
			accessibility={{ container: document.body }}
		>
			<SortableContext
				items={rowKeys}
				strategy={keepRowsInPlace}
				disabled={disabled}
			>
				{children}
			</SortableContext>
		</DndContext>
	);
}

export default SortableTable;
