import type { ReactNode } from 'react';
import { ArrowRight, CircleAlert, CircleCheck, MessageSquarePlus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button, buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { duration, type Machine, type Pool } from '@/demo';
import { evidenceCopy, problemCount } from '@/report';

export function Feedback({ screen, compact = false }: { screen: string; compact?: boolean }) {
  const subject = encodeURIComponent('Prototype feedback: ' + screen);
  return (
    <Button asChild size="sm" variant="outline" className={cn('shrink-0 bg-card', compact && 'h-9 px-2.5 sm:px-3')}>
      <a href={'https://github.com/swenor-consulting/muster-prototype/issues/new?title=' + subject} target="_blank" rel="noreferrer">
        <MessageSquarePlus aria-hidden="true" className={compact ? 'hidden sm:block' : undefined} /> Feedback
      </a>
    </Button>
  );
}

export function PageHeader({ title, summary, action }: { title: string; summary: string; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        <h1 className="text-[1.875rem] leading-tight font-semibold tracking-[-0.045em] sm:text-[2.25rem]">{title}</h1>
        <p className="mt-1.5 text-sm wrap-anywhere text-muted-foreground">{summary}</p>
      </div>
      {action && <div className="sm:pt-1">{action}</div>}
    </div>
  );
}

export function PoolStrip({ pool, action }: { pool: Pool; action?: ReactNode }) {
  const count = problemCount(pool.report);
  const evidence = evidenceCopy[pool.report.evidence];
  const attention = pool.stale || Boolean(pool.waiting) || count > 0;
  const Icon = attention ? CircleAlert : CircleCheck;
  const summary = pool.stale ? 'No recent report from your main machine' : pool.waiting === null ? 'Current job counts not reported' : pool.waiting === 0 ? 'No jobs are waiting for room' : pool.waiting === 1 ? '1 job is waiting for room' : pool.waiting + ' jobs are waiting for room';
  return (
    <section aria-label="Pool status" className={cn('flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-xl border px-3.5 py-3.5 sm:px-4', attention ? 'border-attention-border bg-attention-surface' : 'bg-accent')}>
      <div className="flex min-w-0 items-center gap-3">
        <div className={cn('grid size-8 shrink-0 place-items-center rounded-lg', attention ? 'bg-attention-icon text-attention' : 'bg-card text-good')}>
          <Icon aria-hidden="true" className="size-[17px]" />
        </div>
        <div className="min-w-0">
          <p className="text-sm leading-snug font-semibold">{summary}</p>
          {pool.longestWait !== null && <p className="mt-0.5 text-xs text-attention">{pool.stale ? 'Last reported longest wait' : 'Longest wait'}: {duration(pool.longestWait)}</p>}
          <div className="mt-0.5 flex flex-wrap gap-x-2 gap-y-0.5 text-xs">
            {count > 0 ? <Link to="/problems" className="font-medium text-attention underline underline-offset-2">{count} open {count === 1 ? 'problem' : 'problems'}</Link> : !evidence && <span className="text-muted-foreground">No open problems reported</span>}
            {evidence && <span className="text-muted-foreground">{evidence}</span>}
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5">
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span aria-hidden="true" className={cn('size-1.5 shrink-0 rounded-full bg-current', pool.stale ? 'text-attention' : 'text-good')} />
          {pool.stale ? 'Last heard' : 'Heard'} from {pool.main} {pool.freshness}
        </p>
        {action}
      </div>
    </section>
  );
}

const stateColor: Record<Machine['state'], string> = { Ready: 'text-good', Offline: 'text-attention', Paused: 'text-muted-foreground' };
export function MachineState({ state }: { state: Machine['state'] }) {
  return <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium', stateColor[state])}><span className="size-1.5 rounded-full bg-current" aria-hidden="true" />{state}</span>;
}

export function MemoryBar({ memory, className }: { memory: NonNullable<Machine['memory']>; className?: string }) {
  return (
    <div aria-hidden="true" className={cn('flex h-1.5 overflow-hidden rounded-full bg-muted', className)}>
      <div className="bg-memory-in-use" style={{ width: (100 * memory.inUse / memory.total) + '%' }} />
      <div className="bg-memory-held" style={{ width: (100 * (memory.held - memory.inUse) / memory.total) + '%' }} />
    </div>
  );
}

export function MemoryLegend({ memory }: { memory?: NonNullable<Machine['memory']> }) {
  const values = memory ? [memory.inUse, memory.held - memory.inUse, memory.total - memory.held] : null;
  return (
    <ul className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground" aria-label="Memory breakdown">
      {([['In use', 'bg-memory-in-use'], ['Held, not in use', 'bg-memory-held'], ['Free', 'bg-muted border']] as const).map(([name, color], index) => (
        <li key={name} className="flex items-center gap-1.5">
          <span aria-hidden="true" className={cn('size-2 rounded-full', color)} />{values ? values[index] + ' GB ' + name.toLowerCase() : name}
        </li>
      ))}
    </ul>
  );
}

export function Forward({ to, children }: { to: string; children: ReactNode }) {
  return <Link to={to} className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }), 'shrink-0 text-good')}>
    {children}<ArrowRight aria-hidden="true" className="size-3.5" />
  </Link>;
}
