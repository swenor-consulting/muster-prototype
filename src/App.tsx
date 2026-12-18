import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, FlaskConical, RotateCcw } from 'lucide-react';
import { Link, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { PageHeader, PoolStrip } from '@/components/common';
import { Frame, primary, secondary } from '@/components/frame';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { initialPools, sampleApp, type Machine, type Pool, type Removal as RemovalRecord } from '@/demo';
import { createFirstVisit, FirstVisit, FirstVisitAccount, type FirstVisitState } from '@/pages/first-visit';
import { History } from '@/pages/history';
import { Jobs } from '@/pages/jobs';
import { Live } from '@/pages/live';
import { Machines } from '@/pages/machines';
import { emptyMailbox, Messages } from '@/pages/messages';
import { Overview } from '@/pages/overview';
import { Problems } from '@/pages/problems';
import { Removal } from '@/pages/removal';
import { Settings } from '@/pages/settings';
import { applyExample, dismissQuestion, noFitSize, type Example } from '@/report';

const initialState = { pools: initialPools, mailbox: emptyMailbox, prices: {} as Record<string, number | null> };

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

function ComingSoon({ name, pool }: { name: string; pool: Pool }) {
  return (
    <>
      <PageHeader title={name} summary="Coming in this prototype." />
      <PoolStrip pool={pool} />
      <div><Link to="/" className={buttonVariants({ variant: 'outline' })}><ArrowLeft aria-hidden="true" />Back to Overview</Link></div>
    </>
  );
}

export default function App() {
  const [{ pools, mailbox, prices }, setState] = useState(initialState);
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
  const screen = [...primary, ...secondary].find((item) => item.path === pathname)?.name ?? ({ '/about': 'About this prototype', '/messages': 'Messages', '/removal': 'Removal' }[pathname] ?? 'Page not found');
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
    updatePool((current) => current.removal ? current : { ...current, removal });
  }

  function reportRemovalProgress() {
    updatePool((current) => {
      const request = current.removal;
      if (!request || request.choice !== 'after-job' || request.needsSiteFinish || current.stale) return current;
      const machine = current.machines.find((item) => item.id === request.machineId);
      if (!machine || machine.id === current.main || machine.state === 'Offline') return current;
      if (machine.state !== 'Paused') return { ...current, machines: current.machines.map((item) => item.id === machine.id ? { ...item, pendingPause: undefined, state: 'Paused' } : item) };
      if (machine.drained) return { ...current, removal: { ...request, needsSiteFinish: true } };
      return { ...current, machines: current.machines.map((item) => item.id === machine.id ? { ...item, drained: true, jobs: 0 } : item) };
    });
  }

  function cancelRemoval() {
    updatePool((current) => {
      const request = current.removal;
      if (!request || request.choice !== 'after-job' || request.needsSiteFinish) return current;
      return { ...current, removal: undefined, machines: current.machines.map((item) => item.id === request.machineId ? { ...item, state: 'Ready', pendingPause: undefined } : item) };
    });
  }

  function finishRemoval() {
    updatePool((current) => {
      const request = current.removal;
      if (!request || (request.choice === 'after-job' && !request.needsSiteFinish)) return current;
      return { ...current, stale: current.stale || request.machineId === current.main, removal: undefined, removed: [...current.removed, { id: request.machineId, name: request.name }], machines: current.machines.filter((item) => item.id !== request.machineId) };
    });
    navigate('/removal');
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
        ...(old && { running: null, waiting: null, longestWait: null, typicalWait: null }),
        ...(example === 'current' && { running: 0, waiting: 0, longestWait: null, typicalWait: null }),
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
        <Route index element={<Overview key={pool.id} pool={pool} onAdd={onAdd} />} />
        <Route path="/machines" element={<Machines key={pool.id} pool={pool} onAdd={onAdd} onChange={updateMachine} />} />
        <Route path="/removal" element={<Removal pool={pool} machineId={new URLSearchParams(search).get('machine')} onRequest={requestRemoval} onCleared={reportRemovalProgress} onFinish={finishRemoval} onCancel={cancelRemoval} />} />
        <Route path="/settings" element={<Settings key={pool.id} pool={pool} onRename={(name) => updatePool((current) => ({ ...current, name }))} onAppReport={(present) => updatePool((current) => ({ ...current, app: present ? sampleApp : null }))} />} />
        <Route path="/jobs" element={<Jobs key={pool.id} pool={pool} />} />
        <Route path="/history" element={<History key={pool.id} pool={pool} price={prices[poolId] ?? null} onPrice={(price) => setState((previous) => ({ ...previous, prices: { ...previous.prices, [poolId]: price } }))} />} />
        <Route path="/live" element={<Live key={pool.id} pool={pool} />} />
        <Route path="/problems" element={<Problems pool={pool} onReport={onReport} onDismiss={(subject) => updatePool((current) => ({ ...current, report: dismissQuestion(current.report, subject) }))} />} />
        <Route path="/messages" element={<Messages pool={pool} pools={pools} box={mailbox} onChange={(box) => setState((previous) => ({ ...previous, mailbox: box }))} />} />
        <Route path="/about" element={<About reset={reset} />} />
        <Route path="/job-sizes" element={<ComingSoon pool={pool} name="Job sizes" />} />
        <Route path="*" element={<><PageHeader title="Page not found" summary="That page isn’t in the Muster prototype." /><div><Link to="/" className={buttonVariants()}><ArrowLeft aria-hidden="true" />Back to Overview</Link></div></>} />
      </Routes>
    </Frame>
  );
}
