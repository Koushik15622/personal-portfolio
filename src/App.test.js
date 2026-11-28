import { render, screen } from '@testing-library/react';
import App from './App';

test('opens website intelligence with AI sharing off by default', () => {
  window.history.replaceState({}, '', '/projects/site-insights');
  render(<App />);
  expect(screen.getByRole('heading', { name: 'Website OSINT' })).toBeInTheDocument();
  expect(screen.getByRole('checkbox', { name: /AI provider/ })).not.toBeChecked();
  window.history.replaceState({}, '', '/');
});
