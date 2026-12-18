import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, FlaskConical, MemoryStick, Server } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader, PoolStrip } from '@/components/common';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { duration, type Pool } from '@/demo';
import { cn } from '@/lib/utils';

type Model = 'extra' | 'memory';
const memoryAmounts = [8, 16, 32] as const;
type MemoryAmount = typeof memoryAmounts[number];
const samples: Record<string, { extra: number; memory: Record<MemoryAmount, number> }> = {
  'oak-01': { extra: 74, memory: { 8: 104, 16: 95, 32: 89 } },
  'cedar-02': { extra: 80, memory: { 8: 107, 16: 97, 32: 93 } },
  'birch-03': { extra: 94, memory: { 8: 115, 16: 109, 32: 109 } },
};
const baseline = 115;
const supported = (id: string) => Object.hasOwn(samples, id);

type Choice = { id: string; model: Model; amount: MemoryAmount };
export function Replay({ pool }: { pool: Pool }) {
  const machines = pool.machines.filter((machine) => supported(machine.id) && machine.memory && machine.state !== 'Offline');
  const [choice, setChoice] = useState<Choice>({ id: machines[0]?.id ?? '', model: 'extra', amount: 16 });
  const [compared, setCompared] = useState<Choice | null>(null);
  const available = pool.id === 'oak' && !pool.stale && machines.length > 0;
  const chosen = machines.find((machine) => machine.id === choice.id);
  const result = compared && machines.find((machine) => machine.id === compared.id);
  const wait = result && compared ? (compared.model === 'extra' ? samples[result.id].extra : samples[result.id].memory[compared.amount]) : null;
  const resultStatus = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (compared && !window.matchMedia('(min-width: 80rem)').matches) resultStatus.current?.focus();
  }, [compared]);
  return <>
    <PageHeader title="Try a change" summary="Compare seven recorded sample days with one change. Nothing changes in the pool." action={<Link className={buttonVariants({ variant: 'outline' })} to="/machines"><ArrowLeft aria-hidden="true" />Machines</Link>} />
    <PoolStrip pool={pool} />
    {!available ? <Card className="space-y-1 rounded-xl p-4 shadow-xs"><h2 className="font-semibold">No comparison to show</h2><p className="text-sm text-muted-foreground">There isn’t a current answer and machine measurement for this sample pool.</p></Card> : <div className="grid min-w-0 items-start gap-4 xl:grid-cols-2">
      <Card className="gap-4 rounded-xl p-4 shadow-xs sm:p-5">
        <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); if (chosen) setCompared(choice); }}>
          <fieldset className="space-y-2"><legend className="mb-2 font-semibold">What would you change?</legend>
            {([['extra', 'Another machine like one I have', Server], ['memory', 'More memory on one machine', MemoryStick]] as const).map(([value, name, Icon]) => <label key={value} className="flex items-center gap-2 rounded-lg border p-3 text-sm has-checked:border-good has-checked:bg-accent"><input type="radio" name="model" value={value} checked={choice.model === value} onChange={() => { setChoice({ ...choice, model: value }); setCompared(null); }} /><Icon aria-hidden="true" className="size-4 text-good" />{name}</label>)}
          </fieldset>
          <div className="flex flex-wrap gap-3"><label className="grid min-w-32 basis-40 gap-1 text-sm font-medium">Machine<select className="w-full rounded-md border bg-background p-2 text-sm" value={choice.id} onChange={(event) => { setChoice({ ...choice, id: event.target.value }); setCompared(null); }}>{machines.map((machine) => <option key={machine.id} value={machine.id}>{machine.name}</option>)}</select></label>
            {choice.model === 'memory' && <label className="grid gap-1 text-sm font-medium">Added memory<select className="rounded-md border bg-background p-2 text-sm" value={choice.amount} onChange={(event) => { setChoice({ ...choice, amount: Number(event.target.value) as MemoryAmount }); setCompared(null); }}>{memoryAmounts.map((value) => <option key={value} value={value}>+{value} GB</option>)}</select></label>}
          </div>
          {chosen?.memory && <p className="text-xs text-muted-foreground">{choice.model === 'extra' ? 'Another sample machine with ' + chosen.processors + ' processors and ' + chosen.memory.total + ' GB.' : chosen.name + ': ' + chosen.memory.total + ' GB + ' + choice.amount + ' GB = ' + (chosen.memory.total + choice.amount) + ' GB in this comparison.'}</p>}
          <Button size="sm" disabled={!chosen}><FlaskConical aria-hidden="true" />Compare sample waits</Button>
        </form>
      </Card>
      <Card className={cn('min-w-0 gap-4 rounded-xl p-4 shadow-xs sm:p-5', wait !== null && 'max-xl:-order-1')} aria-label="Comparison result">
        <div className="flex flex-wrap items-start justify-between gap-2"><div><h2 className="font-semibold">9 in 10 jobs started within</h2><p className="mt-1 text-xs text-muted-foreground">1,184 waits recorded over the same seven sample days.</p></div><Badge variant="outline">Sample replay</Badge></div>
        {wait !== null && result && compared ? <>
          <div className="grid grid-cols-2 gap-3 border-y py-4">
            <div className="rounded-lg border p-2.5 sm:p-3"><p className="text-xs text-muted-foreground">Current sample</p><p className="mt-1 text-base font-semibold tabular-nums sm:text-xl">{duration(baseline)}</p></div>
            <div className="rounded-lg border border-good/25 bg-accent p-2.5 sm:p-3"><p className="text-xs text-good">With this change</p><p className="mt-1 text-base font-semibold tabular-nums text-good sm:text-xl">{duration(wait)}</p></div>
          </div>
          <p ref={resultStatus} tabIndex={-1} role="status" className="flex scroll-mt-20 items-center gap-2 text-sm font-semibold text-good">{wait === baseline ? 'No change in this sample' : <><ArrowDown aria-hidden="true" className="size-4" />{duration(baseline - wait)} less wait in this sample</>}</p>
          <p className="text-xs text-muted-foreground">{compared.model === 'extra' ? 'Another machine like ' + result.name + '.' : compared.amount + ' GB added to ' + result.name + ' in the model only.'} This is not a forecast or a change to the pool.</p>
        </> : <p className="rounded-lg border bg-muted/50 p-3 text-sm text-muted-foreground">Choose a change to compare it with the current sample.</p>}
      </Card>
    </div>}
  </>;
}
