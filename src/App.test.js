import { fireEvent, render, screen, within } from '@testing-library/react';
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
  ['iam', '0', '0', 22, [[22, 0], [1, 1], [1, 1], [0, 3], [1, 1]]],
  ['earlier', '-1', '-0.12', 140, [[53, 28], [57, 2], [67, 0], [16, 3], [0, 4]]]
])('reproduces the article comparison for %s', (scenario, family, policy, urgent, errors) => {
  window.history.replaceState({}, '', '/projects/cloud-triage?scenario=' + scenario);
  render(<App />);
  expect(screen.getByLabelText('Training round')).toHaveValue('20');
  expect(screen.getByLabelText('Results for organisation')).toHaveValue('1');
  expect(screen.getByLabelText('Finding family')).toHaveValue(family);
  expect(screen.getByLabelText('Healthcare escalation')).toHaveValue(policy);
  expect(screen.getByText(new RegExp(urgent + ' urgent and'))).toBeInTheDocument();
  const table = screen.getByRole('table', { name: 'Triage on unseen findings' });
  const rows = within(table).getAllByRole('row').slice(1);
  expect(rows.map(row => within(row).getAllByRole('cell').slice(1).map(cell => Number(cell.textContent)))).toEqual(errors);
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
