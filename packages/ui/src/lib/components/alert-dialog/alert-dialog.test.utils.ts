import { page } from 'vitest/browser';

export const trigger = () => page.getByRole('button', { name: 'Delete', exact: true });
export const content = () => page.getByTestId('content');
export const action = () => page.getByRole('button', { name: 'Delete snapshot' });
