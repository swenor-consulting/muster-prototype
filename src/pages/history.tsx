import { useState } from 'react';
import { ArrowDown, ArrowUp, ExternalLink, Timer } from 'lucide-react';
import { PageHeader } from '@/components/common';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { duration, type Pool } from '@/demo';
import { exampleWorkflow, githubPrice, pictureFor, receipts, usage, waits, type Picture } from '@/board';
import { BoardCard, FinishedTable, PictureMenu, PictureStatus } from './jobs';

const integer = new Intl.NumberFormat('en-US');
const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

function Cost({ price, onPrice, minutes, machines, days }: { price: number | null; onPrice: (price: number | null) => void; minutes: number; machines: number; days: number }) {
  const [text, setText] = useState(price === null ? '' : String(price));
  const poolCost = price === null ? null : price * machines * days / 30;
  const githubCost = minutes * githubPrice.rate;
  const diff = poolCost === null ? 0 : poolCost - githubCost;
  const Direction = diff < 0 ? ArrowDown : ArrowUp;
  return <Card className="min-w-0 gap-4 rounded-xl p-4 shadow-xs sm:p-5">
    <div><h2 className="font-semibold">Cost comparison</h2><p className="mt-0.5 text-xs text-muted-foreground">Compare recorded minutes with your own monthly price per machine.</p></div>
    {poolCost !== null && <>
      <dl className="grid grid-cols-2 gap-3">
        <div className="rounded-lg border p-3"><dt className="text-xs text-muted-foreground">Your machines</dt><dd className="mt-1 text-lg font-semibold tabular-nums">{currency.format(poolCost)}</dd><dd className="text-xs text-muted-foreground">{currency.format(price!)} × {machines} machines × {days}/30 month</dd></div>
        <div className="rounded-lg border p-3"><dt className="text-xs text-muted-foreground">GitHub · Linux 2-core x64</dt><dd className="mt-1 text-lg font-semibold tabular-nums">{currency.format(githubCost)}</dd><dd className="text-xs text-muted-foreground">$0.006 / min · <a href={githubPrice.url} target="_blank" rel="noreferrer" className="underline underline-offset-2">Public rate</a></dd></div>
      </dl>
      <p className="flex items-center gap-1.5 text-sm font-medium">{Math.abs(diff) >= 0.005 && <Direction aria-hidden="true" className="size-4 text-muted-foreground" />}{Math.abs(diff) < 0.005 ? 'The estimates are the same.' : currency.format(Math.abs(diff)) + (diff < 0 ? ' less for your machines' : ' less at GitHub')}</p>
      <p className="text-xs text-muted-foreground">Estimates, not bills. The machine price is yours. GitHub’s rate is applied to the same recorded minutes, before job rounding, included minutes or differences in speed and job size.</p>
    </>}
    <form className="space-y-2 border-t pt-4" onSubmit={(event) => { event.preventDefault(); if (text.trim()) onPrice(Number(text)); }}>
      <label htmlFor="machine-price" className="block text-sm font-medium">Monthly price per machine (USD)</label>
      <div className="flex flex-wrap gap-2"><Input id="machine-price" type="number" min="0" max="1000000" step="0.01" required value={text} onChange={(event) => setText(event.target.value)} className="min-w-0 max-w-36 text-base sm:text-sm" /><Button size="sm">{price === null ? 'Show comparison' : 'Update price'}</Button>{price !== null && <Button type="button" size="sm" variant="ghost" onClick={() => { setText(''); onPrice(null); }}>Clear price</Button>}</div>
      <p className="text-xs text-muted-foreground">For this sample pool. Nothing is sent to the machines.</p>
    </form>
  </Card>;
}

export function History({ pool, price, onPrice }: { pool: Pool; price: number | null; onPrice: (price: number | null) => void }) {
  const [selected, setSelected] = useState<Picture>('current');
  const [window, setWindow] = useState(1);
  const [outcome, setOutcome] = useState('All results');
  const picture = pictureFor(pool, selected);
  const period = usage[window];
  const rows = outcome === 'All results' ? receipts : receipts.filter((job) => job.result === outcome);
  return <>
    <PageHeader title="History" summary="See how long jobs waited, what ran and what it might have cost." action={<PictureMenu onPicture={setSelected} />} />
    <PictureStatus pool={pool} picture={picture} />
    {picture === 'unavailable' ? <BoardCard title="History not known"><p className="p-4 text-sm text-muted-foreground">The main machine did not provide these records. There are no minutes or costs to show.</p></BoardCard> : <>
      <div className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Card className="gap-4 rounded-xl p-4 shadow-xs sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">Usage</h2><div className="flex flex-wrap gap-1" role="group" aria-label="Usage period">{usage.map(({ days }, index) => <Button key={days} size="sm" variant={window === index ? 'secondary' : 'ghost'} aria-pressed={window === index} onClick={() => setWindow(index)}>{days === 1 ? '24 hours' : days + ' days'}</Button>)}</div></div>
          <dl className="grid gap-3 sm:grid-cols-3">
            {[['Jobs the pool saw finish', period.jobs], ['Recorded minutes', period.minutes], ['No time recorded', period.withoutTime]].map(([label, count]) => <div key={label} className="rounded-lg border px-3 py-2.5"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 text-xl font-semibold tabular-nums">{integer.format(Number(count))}</dd></div>)}
          </dl>
          <p className="text-xs text-muted-foreground">Usage counts by whole hours from {period.days === 1 ? '17 Dec' : period.days === 7 ? '11 Dec' : '18 Nov'} at 09:00 in this sample. Minutes exclude jobs with no time recorded.</p>
          <p className="text-xs text-muted-foreground">The main machine keeps the individual records for the pool’s retention period; counts and minutes can go back further. GitHub can still show a job as running if it ended early on its machine.</p>
        </Card>
        <Cost price={price} onPrice={onPrice} minutes={period.minutes} days={period.days} machines={pool.machines.length} />
      </div>
      <BoardCard title="How long jobs waited" note="Recorded jobs with a wait and a GitHub end time in the last seven days. The pool may keep fewer than seven days of records.">
        <Table aria-label="How long jobs waited"><TableHeader><TableRow className="bg-muted/40 text-xs"><TableHead scope="col" className="pl-4">Size</TableHead><TableHead scope="col">Counted</TableHead><TableHead scope="col">Half within</TableHead><TableHead scope="col">9 in 10 within</TableHead><TableHead scope="col">Longest</TableHead></TableRow></TableHeader><TableBody>
          {waits.map(({ size, recorded, half, nine, longest }) => <TableRow key={size}><TableCell className="pl-4 font-medium">{size}</TableCell><TableCell className="tabular-nums">{integer.format(recorded)}</TableCell>{[half, nine, longest].map((value, index) => <TableCell className="tabular-nums" key={index}>{duration(value)}</TableCell>)}</TableRow>)}
        </TableBody></Table>
      </BoardCard>
      <BoardCard title="A size to review" note="Suggestions don’t edit a workflow or open a pull request.">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 text-sm sm:px-5"><div className="max-w-prose space-y-1"><p className="flex items-center gap-2 font-medium"><Timer aria-hidden="true" className="size-4 text-muted-foreground" />Validate prototype · review a 6 GB memory limit</p><p className="text-xs text-muted-foreground">Across 18 comparable sample runs in seven days, the largest measured working set was 3.2 GB and the largest measured resident memory was 3.5 GB. None recorded memory pressure or a job killed for lack of memory.</p><p className="text-xs text-muted-foreground">For review only. Samples can miss spikes, so there’s no suggested workflow change.</p></div><a href={exampleWorkflow} target="_blank" rel="noreferrer" className={buttonVariants({ variant: 'outline', size: 'sm' })}>Open recorded workflow <ExternalLink aria-hidden="true" /></a></div>
      </BoardCard>
      <BoardCard title="Jobs the pool saw finish" note="Latest first. A job that ended just before the pool answered can be missing.">
        <label className="flex flex-wrap items-center gap-2 border-b px-4 py-2 text-sm sm:px-5">Result<select value={outcome} onChange={(event) => setOutcome(event.target.value)} className="rounded-md border bg-background px-2 py-1 text-sm">{['All results', 'Passed', 'Failed', 'Not reported'].map((value) => <option key={value}>{value}</option>)}</select></label>
        <FinishedTable records={rows} details />
      </BoardCard>
    </>}
  </>;
}
