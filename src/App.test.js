import { fireEvent, render, screen } from '@testing-library/react';
import App from './App';
import { Background } from './components/Background';
import { researchPosts } from './components/researchPosts';

test('Projects & Research opens the articles before the demos', () => {
  window.history.replaceState({}, '', '/#projects');
  render(<Background />);
  window.history.replaceState({}, '', '/');
  const links = screen.getAllByRole('link').map(link => link.getAttribute('href'));
  for (const post of researchPosts) expect(links).toContain('/blogs/' + post._id);
  expect(screen.getByRole('link', { name: /^Federated Triage/ }))
    .toHaveAttribute('href', '/blogs/cloud-security-triage');
});

test('opens website intelligence with AI sharing off by default', () => {
  window.history.replaceState({}, '', '/projects/site-insights');
  render(<App />);
  expect(screen.getByRole('heading', { name: 'Website OSINT' })).toBeInTheDocument();
  expect(screen.getByRole('checkbox', { name: /AI provider/ })).not.toBeChecked();
  window.history.replaceState({}, '', '/');
});

test('opens federated training and controls the missing IAM history', () => {
  window.history.replaceState({}, '', '/projects/cloud-triage');
  render(<App />);
  expect(screen.getByRole('heading', { name: /federated cloud security triage/i })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /pause/i }));
  expect(screen.getByRole('button', { name: /resume/i })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /settings/i }));
  expect(screen.getByText(/^0 IAM ·/)).toBeVisible();
  fireEvent.click(screen.getByLabelText(/exclude IAM/i));
  expect(screen.queryByText(/^0 IAM ·/)).toBeNull();
  window.history.replaceState({}, '', '/');
});

test.each([
  ['/projects/cloud-triage?view=replay', /federated cloud security triage/i],
  ['/blogs/cloud-security-triage?view=replay', /sharing cloud logs/i]
])('old bookmarks open only the federated study at %s', (url, heading) => {
  window.history.replaceState({}, '', url);
  render(<App />);
  expect(screen.getByRole('heading', { name: heading, level: 1 })).toBeInTheDocument();
  expect(document.querySelector('a[href*="view=replay"]')).toBeNull();
  expect(screen.queryByText(/Qwen/i)).toBeNull();
  window.history.replaceState({}, '', '/');
});
