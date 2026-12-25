// eslint-disable-next-line no-restricted-imports -- ListContext is scoped to the component, not shared state
import { createContext } from 'react';

import type { ListContextValue } from './types';

const ListContext = createContext<ListContextValue>({});

export default ListContext;
