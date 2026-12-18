import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, FlaskConical, RotateCcw } from 'lucide-react';
import { Link, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { PageHeader, PoolStrip } from '@/components/common';
import { Frame, primary, secondary } from '@/components/frame';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { initialPools, type Machine, type Pool } from '@/demo';
import { createFirstVisit, FirstVisit, FirstVisitAccount, Settings, type FirstVisitState } from '@/pages/first-visit';
import { Machines } from '@/pages/machines';
import { Overview } from '@/pages/overview';

const secondaryScreens = [...primary.slice(2).filter(({ path }) => path !== '/settings'), ...secondary];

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
  const [pools, setPools] = useState(initialPools);
  const [poolId, setPoolId] = useState(initialPools[0].id);
  const { pathname } = useLocation();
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
  const screen = [...primary, ...secondary].find((item) => item.path === pathname)?.name ?? (pathname === '/about' ? 'About this prototype' : 'Page not found');
  const onAdd = useCallback((machine: Machine) => {
    setPools((previous) => previous.map((candidate) => candidate.id === poolId ? { ...candidate, machines: [...candidate.machines, machine] } : candidate));
  }, [poolId]);
  function reset() {
    setPools(initialPools);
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
        <Route path="/machines" element={<Machines key={pool.id} pool={pool} onAdd={onAdd} />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/about" element={<About reset={reset} />} />
        {secondaryScreens.map(({ path, name }) => <Route key={path} path={path} element={<ComingSoon pool={pool} name={name} />} />)}
        <Route path="*" element={<><PageHeader title="Page not found" summary="That page isn’t in the Muster prototype." /><div><Link to="/" className={buttonVariants()}><ArrowLeft aria-hidden="true" />Back to Overview</Link></div></>} />
      </Routes>
    </Frame>
  );
}
