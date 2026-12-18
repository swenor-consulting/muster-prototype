import { useState } from 'react';
import { CheckCircle2, CircleX, Clock3, ListTodo, Play, Server, Timer } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Area, AreaChart, CartesianGrid, ReferenceLine, XAxis, YAxis } from 'recharts';
import { Forward, MemoryBar, MemoryLegend, PageHeader, PoolStrip, UpgradeNotice } from '@/components/common';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { duration, type Machine, type Pool, type Removal } from '@/demo';
import { cn } from '@/lib/utils';
import { AddMachine } from './add-machine';

const periods = {
  day: [
    { time: '24h ago', seconds: 58 }, { time: '22h ago', seconds: 82 }, { time: '20h ago', seconds: 65 },
    { time: '18h ago', seconds: 31 }, { time: '16h ago', seconds: 35 }, { time: '14h ago', seconds: 57 },
    { time: '12h ago', seconds: 49 }, { time: '10h ago', seconds: 164 }, { time: '8h ago', seconds: 69 },
    { time: '6h ago', seconds: 103 }, { time: '4h ago', seconds: 47 }, { time: '2h ago', seconds: 86 }, { time: 'Now', seconds: 53 },
  ],
  week: [
    { time: '7d ago', seconds: 57 }, { time: '6d ago', seconds: 72 }, { time: '5d ago', seconds: 33 },
    { time: '4d ago', seconds: 116 }, { time: '3d ago', seconds: 87 }, { time: '2d ago', seconds: 156 },
    { time: 'Yesterday', seconds: 96 }, { time: 'Today', seconds: 54 },
  ],
};
const chart = { seconds: { label: 'Wait', color: 'var(--plot)' } } satisfies ChartConfig;

function WaitChart({ pool }: { pool: Pool }) {
  const [range, setRange] = useState<keyof typeof periods>('day');
  const data = periods[range];
  return (
    <Card className="min-w-0 gap-0 rounded-xl py-0 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2 px-4 pt-4 sm:px-5 sm:pt-5">
        <div>
          <h2 className="text-[0.9375rem] font-semibold tracking-tight">Queue wait</h2>
          <p className="mt-1 text-xs text-muted-foreground">Time from waiting to starting a job</p>
        </div>
        {pool.typicalWait !== null && <div role="group" aria-label="Queue wait period" className="inline-flex items-center gap-0.5 rounded-lg bg-muted p-0.5">
          <Button size="sm" variant="ghost" aria-pressed={range === 'day'} onClick={() => setRange('day')} className="h-7 px-2.5 text-xs text-muted-foreground aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-xs">24 hours</Button>
          <Button size="sm" variant="ghost" aria-pressed={range === 'week'} onClick={() => setRange('week')} className="h-7 px-2.5 text-xs text-muted-foreground aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-xs">7 days</Button>
        </div>}
      </div>
      {pool.typicalWait === null ? (
        <p className="grid min-h-52 place-items-center text-sm text-muted-foreground">Wait times not reported</p>
      ) : <>
        <div className="mt-3 flex items-center justify-end gap-1.5 px-4 text-[11px] text-muted-foreground sm:px-5">
          <span className="w-4 border-t border-dashed border-plot-target" aria-hidden="true" />Target: {duration(pool.waitTarget)}
        </div>
        <ChartContainer config={chart} className="mt-1 mb-3 h-44 w-full min-w-0 aspect-auto px-2 sm:h-52 sm:px-3" aria-label={'Queue wait over ' + (range === 'day' ? '24 hours' : '7 days')}>
          <AreaChart accessibilityLayer data={data} margin={{ left: 0, right: 15, top: 9, bottom: 1 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="time" minTickGap={30} tick={{ fill: 'var(--muted-foreground)' }} tickLine={false} axisLine={false} tickMargin={9} interval="preserveStartEnd" />
            <YAxis width={47} domain={[0, (max: number) => Math.max(max, pool.waitTarget)]} tick={{ fill: 'var(--muted-foreground)' }} tickLine={false} axisLine={false} tickFormatter={(value: number) => value === 0 ? '0' : duration(value)} />
            <ReferenceLine y={pool.waitTarget} stroke="var(--plot-target)" strokeDasharray="4 4" />
            <ChartTooltip isAnimationActive={false} content={<ChartTooltipContent formatter={(value) => <><span className="text-muted-foreground">Wait</span><span className="ml-auto pl-2 font-semibold tabular-nums">{duration(Number(value))}</span></>} />} />
            <Area type="monotone" dataKey="seconds" stroke="var(--color-seconds)" fill="var(--color-seconds)" fillOpacity={0.14} strokeWidth={2} isAnimationActive={false} />
          </AreaChart>
        </ChartContainer>
      </>}
    </Card>
  );
}

function MemoryOverview({ pool }: { pool: Pool }) {
  return (
    <Card className="min-w-0 gap-0 rounded-xl px-4 pt-4 pb-2.5 shadow-xs sm:px-5 sm:pt-5">
      <h2 className="text-[0.9375rem] font-semibold tracking-tight">Memory by machine</h2>
      <div className="mt-1.5"><MemoryLegend /></div>
      <ul className="my-2 flex-1 divide-y divide-border/70">
        {pool.machines.map((machine) => (
          <li key={machine.id} className="space-y-1.5 py-2.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="min-w-0 truncate font-medium">{machine.name}</span>
              <span className={cn('shrink-0 tabular-nums text-muted-foreground', machine.state === 'Offline' && 'text-destructive')}>
                {machine.memory ? machine.memory.inUse + ' / ' + machine.memory.total + ' GB' : machine.state === 'Offline' ? 'Offline' : 'Not measured'}
              </span>
            </div>
            {machine.memory && <MemoryBar memory={machine.memory} />}
          </li>
        ))}
      </ul>
      <div className="-ml-2"><Forward to="/machines">View machines</Forward></div>
    </Card>
  );
}

function RecentJobs({ pool }: { pool: Pool }) {
  return (
    <Card className="min-w-0 gap-0 overflow-hidden rounded-xl py-0 shadow-xs">
      <div className="flex items-center justify-between gap-2 px-4 py-2.5 sm:px-5">
        <h2 className="text-[0.9375rem] font-semibold tracking-tight">Recent jobs</h2>
        <Forward to="/jobs">View jobs</Forward>
      </div>
      {pool.finished.length ? <Table aria-label="Recent jobs">
        <TableHeader className="border-t bg-muted/50">
          <TableRow className="text-xs">
            <TableHead scope="col" className="pl-4 sm:pl-5">Job</TableHead><TableHead scope="col">Result</TableHead><TableHead scope="col" className="hidden sm:table-cell">Machine</TableHead><TableHead scope="col" className="pr-4 text-right sm:pr-5">Finished</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {pool.finished.map((job) => {
            const Icon = job.result === 'Passed' ? CheckCircle2 : CircleX;
            return <TableRow key={job.name}>
              <TableCell className="max-w-[9rem] py-3 pl-4 sm:max-w-none sm:pl-5"><span className="block truncate font-medium">{job.name}</span><span className="block truncate text-xs text-muted-foreground">{job.project}</span></TableCell>
              <TableCell><span className={cn('flex items-center gap-1.5 text-xs font-medium', job.result === 'Passed' ? 'text-good' : 'text-destructive')}><Icon aria-hidden="true" className="size-3.5" />{job.result}</span></TableCell>
              <TableCell className="hidden text-xs text-muted-foreground sm:table-cell">{job.machine}</TableCell>
              <TableCell className="pr-4 text-right text-xs text-muted-foreground sm:pr-5">{job.finished}</TableCell>
            </TableRow>;
          })}
        </TableBody>
      </Table> : <p className="border-t px-4 py-6 text-sm text-muted-foreground sm:px-5">Recent jobs not reported.</p>}
    </Card>
  );
}

export function Overview({ pool, onAdd, onRequestRemoval }: { pool: Pool; onAdd: (machine: Machine) => void; onRequestRemoval: (record: Removal) => void }) {
  const ready = pool.machines.filter((machine) => machine.state === 'Ready').length;
  const offline = pool.machines.filter((machine) => machine.state === 'Offline').length;
  const figures = [
    { name: pool.stale ? 'Last known ready' : 'Machines ready', value: ready, unit: ' / ' + pool.machines.length, detail: offline ? offline + ' offline' : 'No offline machines reported', icon: Server },
    { name: 'Jobs running', value: pool.running, detail: pool.running === null ? null : 'Across ' + ready + ' ready machines', icon: ListTodo },
    { name: 'Jobs waiting', value: pool.waiting, detail: 'Target: under ' + duration(pool.waitTarget), icon: Clock3 },
    { name: 'Typical wait', value: pool.typicalWait, unit: ' s', detail: 'Last 24 hours', icon: Timer },
  ];
  return (
    <>
      <PageHeader title="Overview" summary={'Machines and GitHub Actions jobs in ' + pool.name + '.'} action={
        <Link className={buttonVariants({ variant: 'outline', size: 'sm' })} to="/first-visit" state={{ backToOverview: true }}><Play aria-hidden="true" />Preview first-job setup</Link>
      } />
      <PoolStrip pool={pool} action={pool.managed && <AddMachine pool={pool} onAdd={onAdd} onRequestRemoval={onRequestRemoval} />} />
      <UpgradeNotice pool={pool} />
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border shadow-xs md:grid-cols-4">
        {figures.map(({ name, value, unit, detail, icon: Icon }) => <div key={name} className="min-w-0 bg-card px-3.5 py-3.5 sm:px-5 sm:py-4">
          <dt className="flex items-center justify-between gap-1 text-xs font-medium text-muted-foreground sm:text-sm">{name}<Icon aria-hidden="true" className="hidden size-4 shrink-0 text-muted-foreground/80 min-[380px]:block" strokeWidth={1.6} /></dt>
          <dd className="mt-1 text-[1.65rem] leading-tight font-semibold tracking-tight tabular-nums sm:text-[1.9rem]">
            {value ?? <span className="text-base font-medium text-muted-foreground">Not reported</span>}{value !== null && unit && <span className="text-sm font-normal text-muted-foreground sm:text-base">{unit}</span>}
          </dd>
          {value !== null && detail && <dd className="mt-0.5 text-xs text-muted-foreground">{detail}</dd>}
        </div>)}
      </dl>
      <div className="grid min-w-0 gap-4 sm:gap-5 xl:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]">
        <WaitChart key={pool.id} pool={pool} /><MemoryOverview pool={pool} />
      </div>
      <RecentJobs pool={pool} />
    </>
  );
}
