import type { MouseEvent } from 'react';

/** Keeps a press on the list from taking the focus out of the search field. */
export const keepFocus = (event: MouseEvent): void => event.preventDefault();
