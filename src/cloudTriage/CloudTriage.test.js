import { fireEvent, render, screen } from '@testing-library/react';
import { CloudTriage } from './CloudTriage';

test('filters the archived findings and compares paired records', () => {
  render(<CloudTriage />);
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'customer exports' } });
  fireEvent.click(screen.getByLabelText(/model disagreements only/i));
  expect(screen.queryByRole('button', { name: /finding-001-tagged/i })).toBeNull();
  expect(screen.getByRole('button', { name: /finding-001 production/i })).toBeInTheDocument();
  fireEvent.click(screen.getByLabelText(/model disagreements only/i));
  const tagged = screen.getByRole('button', { name: /finding-001-tagged/i });
  fireEvent.click(tagged);
  expect(tagged).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByText(/Added resource tag/)).toBeInTheDocument();
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'absent-record-xyz' } });
  expect(screen.getByRole('status')).toHaveTextContent('No findings match');
});
