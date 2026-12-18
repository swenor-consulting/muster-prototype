import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, FlaskConical, RotateCcw } from 'lucide-react';
import { Link, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { PageHeader } from '@/components/common';
import { Frame, primary, secondary } from '@/components/frame';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { initialPools, sampleApp, type Machine, type Pool, type Removal as RemovalRecord } from '@/demo';
import { createFirstVisit, FirstVisit, FirstVisitAccount, type FirstVisitState } from '@/pages/first-visit';
import { History } from '@/pages/history';
import { JobSizes, sampleSizes, sampleSlots, type Size, type SizeChange } from '@/pages/job-sizes';
import { Jobs } from '@/pages/jobs';
import { Live } from '@/pages/live';
import { Machines } from '@/pages/machines';
import { emptyMailbox, Messages } from '@/pages/messages';
import { Organizations, type OrganizationPhase } from '@/pages/organizations';
import { Overview } from '@/pages/overview';
import { Problems } from '@/pages/problems';
import { Removal } from '@/pages/removal';
import { Replay } from '@/pages/replay';
import { Settings } from '@/pages/settings';
import { applyExample, dismissQuestion, noFitSize, type Example } from '@/report';

const initialState = {
  pools: initialPools, mailbox: emptyMailbox, prices: {} as Record<string, number | null>,
  catalogs: { oak: sampleSizes } as Record<string, Size[]>,
  sizeChanges: {} as Record<string, SizeChange | null>,
  organizations: {} as Record<string, OrganizationPhase>,
};

function About({ reset }: { reset: () => void }) {
  return (
    <>
      <PageHeader title="About this prototype" summary="A clickable preview of Hosted Muster, with sample data only." />
      <Card className="w-full max-w-[42rem] gap-4 rounded-xl p-5 shadow-xs sm:p-6">
        <div className="flex items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground"><FlaskConical aria-hidden="true" className="size-[18px]" /></span>
          <div className="space-y-1"><h2 className="font-semibold">Safe to explore</h2><p className="text-sm text-muted-foreground">No real machines, GitHub sign-in or installs. Changes stay in this tab until you reload or start over.</p></div>
        </div>
        <div className="border-t pt-4"><h2 className="font-semibold">Feedback goes to GitHub</h2><p className="mt-1 text-sm text-muted-foreground">The screen name fills in the issue title. Don’t include private information in the issue.</p></div>
        <div className="border-t pt-4"><Button onClick={reset}><RotateCcw aria-hidden="true" />Start over</Button></div>
      </Card>
    </>
  );
}

export default function App() {
  const [{ pools, mailbox, prices, catalogs, sizeChanges, organizations }, setState] = useState(initialState);
  const [poolId, setPoolId] = useState(initialPools[0].id);
  const { pathname, search } = useLocation();
  useEffect(() => {
    const requestedPool = new URLSearchParams(search).get('pool');
    if (requestedPool && initialPools.some((candidate) => candidate.id === requestedPool)) setPoolId(requestedPool);
  }, [search]);
  const firstVisit = pathname === '/first-visit';
  const [journey, setJourney] = useState<FirstVisitState | null>(() => firstVisit ? createFirstVisit() : null);
  const navigate = useNavigate();
  useEffect(() => {
    if (firstVisit) setJourney((previous) => previous ?? createFirstVisit());
  }, [firstVisit]);
  const onSetup = useCallback((setup: FirstVisitState['setup']) => {
    setJourney((previous) => previous && { ...previous, setup });
  }, []);
  const pool = pools.find((candidate) => candidate.id === poolId)!;
  const screen = [...primary, ...secondary].find((item) => item.path === pathname)?.name ?? ({ '/about': 'About this prototype', '/messages': 'Messages', '/removal': 'Removal', '/organizations': 'Organizations', '/try-a-change': 'Try a change' }[pathname] ?? 'Page not found');
  const updatePool = useCallback((update: (pool: Pool) => Pool) => {
    setState((previous) => ({ ...previous, pools: previous.pools.map((candidate) => candidate.id === poolId ? update(candidate) : candidate) }));
  }, [poolId]);
  const onAdd = useCallback((machine: Machine) => {
    updatePool((candidate) => ({ ...candidate, machines: [...candidate.machines, machine] }));
  }, [updatePool]);

  function updateMachine(id: string, update: (machine: Machine) => Machine) {
    updatePool((current) => ({ ...current, machines: current.machines.map((machine) => machine.id === id ? update(machine) : machine) }));
  }

  function requestRemoval(removal: RemovalRecord) {
    updatePool((current) => ({ ...current, removals: [...current.removals, removal] }));
  }

  function reportRemovalProgress(id: string) {
    updatePool((current) => {
      if (current.stale) return current;
      const machine = current.machines.find((item) => item.id === id)!;
      if (machine.state !== 'Paused') return { ...current, machines: current.machines.map((item) => item.id === id ? { ...item, pendingPause: undefined, state: 'Paused' } : item) };
      if (machine.drained) return { ...current, removals: current.removals.map((request) => request.machineId === id ? { ...request, needsSiteFinish: true } : request) };
      return { ...current, machines: current.machines.map((item) => item.id === id ? { ...item, drained: true, jobs: 0 } : item) };
    });
  }

  function cancelRemoval(id: string) {
    updatePool((current) => ({
      ...current, removals: current.removals.filter((request) => request.machineId !== id),
      machines: current.machines.map((item) => item.id === id ? { ...item, state: 'Ready', pendingPause: undefined } : item),
    }));
  }

  function finishRemoval(id: string) {
    updatePool((current) => {
      const request = current.removals.find((item) => item.machineId === id);
      if (!request || (request.choice === 'after-job' && !request.needsSiteFinish)
          || current.machines.some((item) => item.id !== id && item.state === 'Offline')) return current;
      return { ...current, stale: current.stale || id === current.main, removals: current.removals.filter((item) => item.machineId !== id), removed: [...current.removed, { id, name: request.name }], machines: current.machines.filter((item) => item.id !== id) };
    });
    navigate('/removal');
  }

  function reportSizeChange() {
    setState((previous) => {
      const change = previous.sizeChanges[poolId];
      if (!change) return previous;
      const sizes = previous.catalogs[poolId];
      const catalog = change.kind === 'target' ? sizes : change.kind === 'remove' ? sizes.filter((size) => size.name !== change.name) :
        sizes.map((size) => size.name === change.name ? { ...size, processors: change.processors, memory: change.memory } : size);
      const nextPools = previous.pools.map((current) => {
        if (current.id !== poolId) return current;
        if (change.kind === 'target') return { ...current, waitTarget: change.minutes * 60, answer: null };
        return { ...current, machines: current.machines.map((machine) => ({
          ...machine, fits: change.kind === 'remove' ? machine.fits.filter((fit) => fit.size !== change.name) :
            machine.fits.map((fit) => fit.size === change.name ? { ...fit, jobs: sampleSlots(machine, change.name, change.processors, change.memory) } : fit),
        })) };
      });
      return { ...previous, pools: nextPools, catalogs: { ...previous.catalogs, [poolId]: catalog }, sizeChanges: { ...previous.sizeChanges, [poolId]: null } };
    });
  }

  function onReport(example: Example) {
    setState((previous) => {
      const current = previous.pools.find((candidate) => candidate.id === poolId)!;
      const { report, started, ended } = applyExample(current.report, example);
      const old = example === 'not-reported';
      const arrived = example !== 'uncovered' && example !== 'covered';
      const checksMachines = example === 'current' || example === 'unknown' || example === 'no-fit' || example === 'similar-size';
      const machines = checksMachines ? current.machines.map((machine) => {
        const state = machine.state === 'Offline' ? 'Ready' : machine.state;
        const fits = machine.fits.filter(({ size }) => size !== noFitSize);
        if (example === 'no-fit' || example === 'unknown') fits.push({ size: noFitSize, jobs: example === 'no-fit' ? 0 : null });
        return { ...machine, state, fits };
      }) : current.machines;
      const next = {
        ...current, report, machines, stale: arrived ? false : current.stale, freshness: arrived ? 'just now' : current.freshness,
        // These check-in examples do not contain fresh App proof. Queue reads are not check-ins.
        app: arrived ? null : current.app,
        ...(old && { answer: null, running: null, waiting: null, longestWait: null, typicalWait: null }),
        ...(example === 'current' && { answer: 'within-target' as const, running: 0, waiting: 0, longestWait: null, typicalWait: null }),
      };
      const box = previous.mailbox;
      const messages = box.address === 'confirmed' && (started.length || ended.length) ? {
        ...box, messages: [...started.map((problem) => ({ poolId, problem, kind: 'started' as const })),
          ...ended.map((problem) => ({ poolId, problem, kind: 'ended' as const })), ...box.messages],
      } : box;
      return { ...previous, pools: previous.pools.map((candidate) => candidate.id === poolId ? next : candidate), mailbox: messages };
    });
  }

  function reset() {
    setState(initialState);
    setPoolId(initialPools[0].id);
    setJourney(null);
    navigate('/');
  }
  if (pathname === '/first-visit/sign-in' || pathname === '/first-visit/inactive') {
    return <FirstVisitAccount inactive={pathname === '/first-visit/inactive'} />;
  }
  if (firstVisit) {
    return journey && <FirstVisit state={journey} onSetup={onSetup}
      onGitHub={(github) => setJourney((previous) => previous && { ...previous, github })}
      onJob={(job) => setJourney((previous) => previous && { ...previous, job })} />;
  }
  return (
    <Frame pool={pool} pools={pools} screen={screen} onPool={setPoolId}>
      <Routes>
        <Route index element={<Overview key={pool.id} pool={pool} onAdd={onAdd} onRequestRemoval={requestRemoval} />} />
        <Route path="/machines" element={<Machines key={pool.id} pool={pool} onAdd={onAdd} onChange={updateMachine} onRequestRemoval={requestRemoval} />} />
        <Route path="/removal" element={<Removal pool={pool} machineId={new URLSearchParams(search).get('machine')} onRequest={requestRemoval} onCleared={reportRemovalProgress} onFinish={finishRemoval} onCancel={cancelRemoval} />} />
        <Route path="/settings" element={<Settings key={pool.id} pool={pool} onRename={(name) => updatePool((current) => ({ ...current, name }))} onAppReport={(present) => updatePool((current) => ({ ...current, app: present ? sampleApp : null }))} />} />
        <Route path="/jobs" element={<Jobs key={pool.id} pool={pool} />} />
        <Route path="/history" element={<History key={pool.id} pool={pool} price={prices[poolId] ?? null} onPrice={(price) => setState((previous) => ({ ...previous, prices: { ...previous.prices, [poolId]: price } }))} />} />
        <Route path="/live" element={<Live key={pool.id} pool={pool} />} />
        <Route path="/problems" element={<Problems pool={pool} onReport={onReport} onOverTarget={() => updatePool((current) => ({ ...current, answer: 'over-target', waiting: 1, longestWait: current.waitTarget + 60 }))} onDismiss={(subject) => updatePool((current) => ({ ...current, report: dismissQuestion(current.report, subject) }))} />} />
        <Route path="/messages" element={<Messages pool={pool} pools={pools} box={mailbox} onChange={(box) => setState((previous) => ({ ...previous, mailbox: box }))} />} />
        <Route path="/about" element={<About reset={reset} />} />
        <Route path="/job-sizes" element={<JobSizes key={pool.id} pool={pool} sizes={catalogs[poolId] ?? []} pending={sizeChanges[poolId] ?? null} onRequest={(change) => setState((previous) => ({ ...previous, sizeChanges: { ...previous.sizeChanges, [poolId]: change } }))} onReport={reportSizeChange} />} />
        <Route path="/organizations" element={<Organizations pool={pool} phase={organizations[poolId] ?? 'idle'} onChange={(phase) => setState((previous) => ({ ...previous, organizations: { ...previous.organizations, [poolId]: phase } }))} />} />
        <Route path="/try-a-change" element={<Replay key={pool.id} pool={pool} />} />
        <Route path="*" element={<><PageHeader title="Page not found" summary="That page isn’t in the Muster prototype." /><div><Link to="/" className={buttonVariants()}><ArrowLeft aria-hidden="true" />Back to Overview</Link></div></>} />
      </Routes>
    </Frame>
  );
}
