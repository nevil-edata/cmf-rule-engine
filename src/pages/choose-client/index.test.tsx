import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { RoleGuard } from '@/components/shared/RoleGuard';
import type { UserRole } from '@/lib/auth/context';
import ChooseClient from './index';

const chooseClient = vi.fn();
const getClientOptions = vi.fn();
let accountRole: UserRole;
let needsClientChoice: boolean;

vi.mock('@/lib/auth/context', () => ({
  useAuth: () => ({
    user: { email: 'pat@example.com' },
    profile: { role: accountRole, full_name: 'Pat Lee', is_active: true, company_id: null },
    accountRole,
    clientView: null,
    needsClientChoice,
    chooseClient,
    loading: false,
    signOut: vi.fn(),
  }),
}));
vi.mock('@/lib/db/admin-operations', () => ({ getClientOptions: () => getClientOptions() }));

const everyone: UserRole[] = ['admin', 'client_admin', 'client_user'];
const clients = [
  { id: 'sa', name: 'GIG', country: 'Saudi', insuranceType: 'motor', datasets: 1, trees: 2 },
  { id: 'eg', name: 'GIG', country: 'Egypt', insuranceType: 'motor', datasets: 0, trees: 1 },
];

function open(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/choose-client" element={<RoleGuard allowedRoles={everyone}><ChooseClient /></RoleGuard>} />
        <Route path="/home" element={<RoleGuard allowedRoles={everyone}><p>Home page</p></RoleGuard>} />
        <Route path="/admin/logs" element={<RoleGuard allowedRoles={everyone}><p>Logs page</p></RoleGuard>} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  accountRole = 'admin';
  needsClientChoice = true;
  chooseClient.mockReset().mockImplementation(() => {
    needsClientChoice = false;
  });
  getClientOptions.mockReset().mockResolvedValue(clients);
});

describe('Choose a client', () => {
  it('is the first screen for an Admin and tells same-named clients apart', async () => {
    open('/home');
    expect(await screen.findByRole('button', { name: /GIG \(Saudi\).*1 dataset, 2 decision trees/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /GIG \(Egypt\).*0 datasets, 1 decision tree/ })).toBeInTheDocument();
    expect(screen.queryByText('Home page')).not.toBeInTheDocument();
  });

  it('opens Home as the chosen client', async () => {
    open('/admin/logs');
    await userEvent.click(await screen.findByRole('button', { name: /GIG \(Egypt\)/ }));
    expect(chooseClient).toHaveBeenCalledWith({ id: 'eg', name: 'GIG', country: 'Egypt' });
    expect(await screen.findByText('Home page')).toBeInTheDocument();
  });

  it('returns to the page that was asked for with All clients', async () => {
    open('/admin/logs');
    await userEvent.click(await screen.findByRole('button', { name: /All clients/ }));
    expect(chooseClient).toHaveBeenCalledWith('all');
    expect(await screen.findByText('Logs page')).toBeInTheDocument();
  });

  it('still offers All clients when the list cannot be loaded, and can try again', async () => {
    getClientOptions.mockRejectedValueOnce(new Error('offline'));
    open('/choose-client');
    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('button', { name: /GIG \(Saudi\)/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /All clients/ })).toBeInTheDocument();
  });

  it('is not shown to client roles', () => {
    accountRole = 'client_admin';
    needsClientChoice = false;
    open('/choose-client');
    expect(screen.getByText('Home page')).toBeInTheDocument();
    expect(getClientOptions).not.toHaveBeenCalled();
  });
});
