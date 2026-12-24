const reducers = (state: Record<string, never> = {}): Record<string, never> =>
	state;

export type AppState = ReturnType<typeof reducers>;

export default reducers;
