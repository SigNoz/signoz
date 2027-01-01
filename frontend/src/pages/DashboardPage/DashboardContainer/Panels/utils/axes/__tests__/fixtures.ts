import {
	type DashboardtypesAxesDTO,
	DashboardtypesAxisSideDTO,
	type DashboardtypesSecondaryAxisDTO,
	DashboardtypesSecondaryAxisSideDTO,
	DashboardtypesStackModeDTO,
} from 'api/generated/services/sigNoz.schemas';

/** A secondary axis as the server returns it, its defaults filled in. */
export const secondaryAxisOf = (
	axis: Partial<DashboardtypesSecondaryAxisDTO> & { id: string },
): DashboardtypesSecondaryAxisDTO => ({
	side: DashboardtypesSecondaryAxisSideDTO.right,
	stack: DashboardtypesStackModeDTO.none,
	series: [],
	...axis,
});

export const axesOf = (
	axes: Partial<DashboardtypesAxesDTO>,
): DashboardtypesAxesDTO => ({
	side: DashboardtypesAxisSideDTO.left,
	secondary: [],
	...axes,
});
