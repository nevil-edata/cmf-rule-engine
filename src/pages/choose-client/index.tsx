import { useEffect, useMemo, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Building2, Globe, Loader2, LogOut } from 'lucide-react';
import { ClaimCPULogo } from '@/components/brand/BrandLogo';
import { Button } from '@/components/ui/button';
import { SuggestInput } from '@/components/ui/suggest-input';
import { useAuth } from '@/lib/auth/context';
import type { ClientChoice } from '@/lib/auth/clientView';
import { getClientOptions, type ClientOption } from '@/lib/db/admin-operations';
import { cn } from '@/lib/utils';

const HOME = '/home';
/** The search box appears once the list is too long to take in at a glance */
const SEARCH_FROM = 9;

function plural(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`;
}

interface ChoiceCardProps {
  icon: typeof Globe;
  title: string;
  detail: string;
  current: boolean;
  onChoose: () => void;
}

function ChoiceCard({ icon: Icon, title, detail, current, onChoose }: ChoiceCardProps) {
  return (
    <button
      type="button"
      onClick={onChoose}
      aria-current={current || undefined}
      className={cn(
        'group flex w-full items-center gap-4 rounded-xl border bg-card p-4 text-left shadow-[var(--shadow-card)] transition-colors hover:border-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        current ? 'border-primary' : 'border-border'
      )}
    >
      <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-foreground">{title}</span>
        <span className="mt-0.5 block text-sm text-muted-foreground">{detail}</span>
      </span>
      {current && <span className="text-xs font-medium text-primary">Current</span>}
      <ArrowRight
        className="h-4 w-4 flex-shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
        aria-hidden="true"
      />
    </button>
  );
}

/** Admins only, right after signing in: work across all clients, or in one client as its Client Admin. */
export default function ChooseClient() {
  const { user, profile, accountRole, clientView, needsClientChoice, chooseClient, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [clients, setClients] = useState<ClientOption[] | null>(null);
  const [error, setError] = useState(false);
  const [search, setSearch] = useState('');

  const load = () => {
    setError(false);
    setClients(null);
    getClientOptions()
      .then(setClients)
      .catch((err) => {
        console.error('Failed to load clients:', err);
        setError(true);
      });
  };

  useEffect(() => {
    if (accountRole === 'admin') load();
  }, [accountRole]);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (clients ?? []).filter((c) => !q || `${c.name} ${c.country}`.toLowerCase().includes(q));
  }, [clients, search]);

  if (accountRole !== 'admin') {
    return <Navigate to={HOME} replace />;
  }

  const choose = (choice: ClientChoice) => {
    // A link opened before signing in is an Admin page or any client's page, so only the all-clients view returns to it
    const from = (location.state as { from?: string } | null)?.from;
    navigate(choice === 'all' && from ? from : HOME, { replace: true });
    chooseClient(choice);
  };

  const firstName = (profile?.full_name || user?.email?.split('@')[0] || '').split(/[\s._-]/)[0];

  return (
    <div className="flex min-h-screen flex-col bg-background font-sans text-foreground">
      <header className="flex h-16 flex-shrink-0 items-center justify-between bg-sidebar px-6">
        <ClaimCPULogo tone="onDark" className="h-9" />
        <Button
          variant="ghost"
          onClick={() => void signOut()}
          className="gap-2 text-sidebar-foreground hover:bg-sidebar-accent hover:text-white"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </Button>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 space-y-8 px-6 py-12">
        <div>
          <p className="eyebrow mb-2">{firstName ? `Welcome, ${firstName}` : 'Welcome'}</p>
          <h1 className="display text-3xl md:text-4xl">
            Choose a <strong>client</strong>
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground md:text-base">
            See every client at once, or work in one client exactly as its Client Admin does. You can switch at any time
            from the menu.
          </p>
        </div>

        <ChoiceCard
          icon={Globe}
          title="All clients"
          detail="The Admin view: every client's data, companies, users and logs."
          current={!clientView && !needsClientChoice}
          onChoose={() => choose('all')}
        />

        <section aria-label="Clients" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-foreground">Work as a client</h2>
            {(clients?.length ?? 0) >= SEARCH_FROM && (
              <SuggestInput
                className="w-64"
                placeholder="Search clients..."
                value={search}
                onValueChange={setSearch}
                suggestions={(clients ?? []).map((c) => c.name)}
              />
            )}
          </div>

          {error ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4 text-sm">
              <span className="text-destructive">The client list could not be loaded.</span>
              <Button variant="outline" size="sm" onClick={load}>
                Try again
              </Button>
            </div>
          ) : clients === null ? (
            <div className="flex justify-center py-10" role="status" aria-label="Loading clients">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : shown.length === 0 ? (
            <p className="py-6 text-sm text-muted-foreground">
              {search.trim() ? 'No clients match your search.' : 'There are no active clients yet.'}
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {shown.map((c) => (
                <ChoiceCard
                  key={c.id}
                  icon={Building2}
                  title={`${c.name} (${c.country})`}
                  detail={`${plural(c.datasets, 'dataset', 'datasets')}, ${plural(c.trees, 'decision tree', 'decision trees')}`}
                  current={clientView?.id === c.id}
                  onChoose={() => choose({ id: c.id, name: c.name, country: c.country })}
                />
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
