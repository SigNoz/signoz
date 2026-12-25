// eslint-disable-next-line no-restricted-imports -- RowContext is scoped to the component, not shared state
import { createContext } from 'react';

export interface RowContextState {
	gutter?: [number, number];
	wrap?: boolean;
}

const RowContext = createContext<RowContextState>({});

export default RowContext;
