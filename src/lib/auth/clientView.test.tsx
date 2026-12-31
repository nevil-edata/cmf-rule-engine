import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { AuthProvider, useAuth } from './context';
import { getActiveCompanyId, setActiveCompanyId } from './clientView';

let role: 'admin' | 'client_admin';
let userId: string;
let onAuthChange: (event: string, session: object | null) => void;

vi.mock('../db/supabase', () => ({
  supabase: {
    auth: {
      getSession: async () => ({ data: { session: { user: { id: userId } } }, error: null }),
      onAuthStateChange: (callback: typeof onAuthChange) => {
        onAuthChange = callback;
        return { data: { subscription: { unsubscribe: vi.fn() } } };
      },
    },
    from: () => ({
      select: () => ({
        eq: (_column: string, id: string) => ({
          maybeSingle: async () => ({
            data: {
              user_id: id,
              role,
              company_id: role === 'admin' ? null : 'own-company',
              full_name: 'Pat',
              is_active: true,
            },
            error: null,
          }),
        }),
      }),
    }),
  },
}));

function Probe() {
  const { profile, accountRole, clientView, needsClientChoice, chooseClient, loading } = useAuth();
  if (loading) return <p>loading</p>;
  return (
    <>
      <p data-testid="state">
        {[profile?.role, profile?.company_id, accountRole, clientView?.name, needsClientChoice].map(String).join('|')}
      </p>
      <button onClick={() => chooseClient({ id: 'co-1', name: 'Acme', country: 'Saudi' })}>Acme</button>
      <button onClick={() => chooseClient('all')}>All</button>
    </>
  );
}

const state = async () => (await screen.findByTestId('state')).textContent;
const start = () =>
  render(
    <AuthProvider>
      <Probe />
    </AuthProvider>
  );
const press = (name: string) => act(async () => screen.getByRole('button', { name }).click());

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  setActiveCompanyId(null);
  role = 'admin';
  userId = 'admin-1';
});

describe('Admin choosing a client', () => {
  it('has to choose after signing in', async () => {
    start();
    expect(await state()).toBe('admin|null|admin|undefined|true');
  });

  it('becomes the Client Admin of the chosen client, and goes back with All clients', async () => {
    start();
    await state();

    await press('Acme');
    expect(await state()).toBe('client_admin|co-1|admin|Acme|false');
    expect(getActiveCompanyId()).toBe('co-1');

    await press('All');
    expect(await state()).toBe('admin|null|admin|undefined|false');
    expect(getActiveCompanyId()).toBeNull();
  });

  it('keeps the choice when the page is reloaded', async () => {
    const first = start();
    await state();
    await press('Acme');
    first.unmount();
    setActiveCompanyId(null);

    start();
    expect(await state()).toBe('client_admin|co-1|admin|Acme|false');
    expect(getActiveCompanyId()).toBe('co-1');
  });

  it('forgets the remembered tree, dataset and draft rules only when the client changes', async () => {
    const remember = () => localStorage.setItem('ruleBuilder:rules', '[{"id":"r1"}]');
    const remembered = () => localStorage.getItem('ruleBuilder:rules');
    start();
    await state();

    remember();
    await press('All');
    expect(remembered()).not.toBeNull();

    await press('Acme');
    expect(remembered()).toBeNull();

    remember();
    await press('Acme');
    expect(remembered()).not.toBeNull();

    await press('All');
    expect(remembered()).toBeNull();
  });

  it('forgets the choice at sign-out, and never passes it to another account', async () => {
    start();
    await state();
    await press('Acme');
    const stored = sessionStorage.getItem('claimcpu-client-view');

    await act(async () => onAuthChange('SIGNED_OUT', null));
    expect(getActiveCompanyId()).toBeNull();
    expect(sessionStorage.getItem('claimcpu-client-view')).toBeNull();

    sessionStorage.setItem('claimcpu-client-view', stored!);
    await act(async () => onAuthChange('SIGNED_IN', { user: { id: 'admin-2' } }));
    expect(await state()).toBe('admin|null|admin|undefined|true');
  });
});

describe('Everyone else', () => {
  it('is never asked and cannot change company', async () => {
    role = 'client_admin';
    start();
    expect(await state()).toBe('client_admin|own-company|client_admin|undefined|false');

    await press('Acme');
    expect(await state()).toBe('client_admin|own-company|client_admin|undefined|false');
    expect(getActiveCompanyId()).toBeNull();
  });
});
