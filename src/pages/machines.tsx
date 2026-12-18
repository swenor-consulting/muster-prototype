import { useRef, useState } from 'react';
import { ChevronDown, ChevronRight, CircleAlert, Download, ExternalLink, FlaskConical, Search, Server, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Feedback, MachineState, MemoryBar, MemoryLegend, PageHeader, PoolStrip } from '@/components/common';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { liveRoom, liveSizes } from '@/board';
import { duration, sampleUpdate, type Machine, type Pool } from '@/demo';
import { openProblems } from '@/report';
import { AddMachine } from './add-machine';

const filters = ['All states', 'Ready', 'Offline', 'Paused'] as const;

type ChangeMachine = (id: string, update: (machine: Machine) => Machine) => void;

function MachineDetails({ machine, pool, onChange }: { machine: Machine; pool: Pool; onChange: ChangeMachine }) {
  const resource = pool.id === 'oak' && !machine.drained && machine.state !== 'Paused' ? liveRoom.find((sample) => sample.machine === machine.id) : undefined;
  const canPause = pool.managed && !pool.stale && machine.state !== 'Offline' && machine.version === sampleUpdate.newer && !pool.removals.some((request) => request.machineId === machine.id);
  const memory = resource?.memory ?? machine.memory;
  return (
    <>
      <SheetHeader className="space-y-2 border-b p-5 pr-12 sm:p-6 sm:pr-14">
        <div className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground"><Server className="size-5" aria-hidden="true" /></span>
          <div className="min-w-0 space-y-0.5">
            <SheetTitle className="text-[1.25rem] leading-tight font-semibold tracking-tight">{machine.name}</SheetTitle>
            <SheetDescription>{machine.id === pool.main ? 'Main machine · ' : ''}{pool.name}</SheetDescription>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <MachineState state={machine.state} />
          <p className="text-xs text-muted-foreground">{pool.stale ? 'Last heard' : 'Heard'} from {pool.main} {pool.freshness}</p>
        </div>
      </SheetHeader>
      <div className="min-h-0 flex-1 space-y-7 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6 sm:py-6">
        {machine.state === 'Offline' && <div className="flex items-start gap-2 rounded-lg border border-attention-border bg-attention-surface p-3 text-xs text-attention"><CircleAlert aria-hidden="true" className="size-4 shrink-0" /><span>The main machine has not heard from {machine.name}.</span></div>}
        {pool.managed && <section aria-label="Machine changes" className="space-y-2.5 rounded-xl border bg-card p-3.5">
          <h3 className="text-sm font-semibold">Machine changes</h3>
          {canPause && <>
            <p className="text-xs text-muted-foreground">{machine.state === 'Paused' ? 'No new jobs. A paused main machine keeps running the pool.' : 'Pausing stops new jobs, not jobs that have started.'}</p>
            {machine.pendingPause ? <div className="space-y-2">
              <p role="status" className="text-xs text-attention">{machine.pendingPause === 'pause' ? 'Pause' : 'Resume'} requested. Waiting for the main machine to report it.</p>
              <Button size="sm" onClick={() => onChange(machine.id, (current) => ({ ...current, state: current.pendingPause === 'pause' ? 'Paused' : 'Ready', pendingPause: undefined }))}>Preview {machine.pendingPause} report</Button>
            </div> : <Button size="sm" variant="outline" onClick={() => onChange(machine.id, (current) => ({ ...current, pendingPause: current.state === 'Paused' ? 'resume' : 'pause' }))}>{machine.state === 'Paused' ? 'Resume' : 'Pause'}</Button>}
          </>}
          <div><Link className={buttonVariants({ variant: 'ghost', size: 'sm' })} to={'/removal?machine=' + machine.id}>View removal steps <ChevronRight aria-hidden="true" /></Link></div>
        </section>}
        <section className="space-y-3" aria-label="Memory">
          <div className="flex items-center justify-between gap-2"><h3 className="font-semibold">Memory</h3><span className="text-xs text-muted-foreground">{memory ? memory.total + ' GB for jobs' : 'Not measured'}</span></div>
          {memory && <><MemoryBar memory={memory} className="h-2" /><MemoryLegend memory={memory} /></>}
        </section>
        <section className="space-y-2.5" aria-label="Room right now">
          <h3 className="font-semibold">Room right now</h3>
          {resource ? <>
            <p className="text-xs text-muted-foreground">{pool.stale ? 'Last picture at 09:42. This is not current.' : 'Sample picture from ' + pool.main + ' · read 4 s ago.'}</p>
            <dl className="divide-y overflow-hidden rounded-xl border bg-card">{liveSizes.map((size, index) => {
              const room = resource.slots[index];
              return <div key={size} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"><dt><code>{size}</code></dt><dd className={room ? 'text-good' : 'text-muted-foreground'}>{room === null ? 'Not known' : room === 0 ? 'No room now' : 'Room for ' + room + (room === 1 ? ' job' : ' jobs')}</dd></div>;
            })}</dl>
          </> : <p className="text-xs text-muted-foreground">Room right now is not known for this machine.</p>}
        </section>
        <section className="space-y-2.5" aria-label="Job sizes that fit">
          <h3 className="font-semibold">Job sizes that fit</h3>
          <p className="text-xs text-muted-foreground">How many jobs of each size fit when this machine runs nothing else. This doesn’t show room right now.</p>
          {machine.fits.length ? <dl className="divide-y overflow-hidden rounded-xl border bg-card">
            {machine.fits.map(({ size, jobs }) => <div key={size} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3.5 py-2.5 text-xs">
              <dt><code>{size}</code></dt>
              <dd className={jobs ? 'text-good' : 'text-muted-foreground'}>{jobs === null ? 'Not known' : jobs === 0 ? 'Does not fit' : 'Up to ' + jobs + ' at once'}</dd>
            </div>)}
          </dl> : <p className="text-xs text-muted-foreground">Not reported for this machine.</p>}
        </section>
        <section className="space-y-2.5" aria-label="Machine details">
          <h3 className="font-semibold">Machine details</h3>
          <dl className="divide-y border-y text-sm">
            <div className="flex items-center justify-between gap-2 py-2.5"><dt className="text-muted-foreground">Processors</dt><dd className="tabular-nums">{machine.processors}</dd></div>
            <div className="flex items-center justify-between gap-2 py-2.5"><dt className="text-muted-foreground">Muster version</dt><dd className="tabular-nums">{machine.version ?? 'Not reported'}</dd></div>
          </dl>
        </section>
      </div>
      <SheetFooter className="flex-row items-center justify-between gap-2 border-t px-5 py-3 sm:flex-row sm:px-6"><Feedback screen="Machine details" /><SheetClose asChild><Button variant="outline" size="sm">Close</Button></SheetClose></SheetFooter>
    </>
  );
}

export function Machines({ pool, onAdd, onChange }: { pool: Pool; onAdd: (machine: Machine) => void; onChange: ChangeMachine }) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<string>(filters[0]);
  const [detailsId, setDetails] = useState<string | null>(null);
  const details = pool.machines.find((machine) => machine.id === detailsId);
  const opener = useRef<HTMLButtonElement>(null);
  const ready = pool.machines.filter((machine) => machine.state === 'Ready').length;
  const problems = openProblems(pool.report);
  const updateAvailable = pool.machines.some((machine) => machine.version === sampleUpdate.older);
  const normalized = query.trim().toLowerCase();
  const visible = pool.machines.filter((machine) => machine.name.toLowerCase().includes(normalized) && (filter === filters[0] || machine.state === filter));
  return (
    <>
      <PageHeader title="Machines" summary={pool.stale ? 'Showing the last report from ' + pool.main + '.' : 'The main machine reports ' + ready + ' ready in ' + pool.name + '.'} action={pool.managed && <AddMachine pool={pool} onAdd={onAdd} />} />
      <PoolStrip pool={pool} />
      <Card className="flex-row flex-wrap items-center justify-between gap-3 rounded-xl p-3.5 shadow-xs sm:px-4">
        <div className="flex min-w-0 items-start gap-2.5"><FlaskConical aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-good" /><div><h2 className="text-sm font-semibold">{!pool.stale && pool.answer === 'within-target' ? 'No overdue jobs that the pool can see' : 'The pool’s answer is not known'}</h2><p className="mt-0.5 text-xs text-muted-foreground">{pool.stale || pool.answer === null ? 'No current answer from ' + pool.main + '.' : pool.longestWait === null ? 'Target: ' + duration(pool.waitTarget) : 'Longest reported wait: ' + duration(pool.longestWait) + ' · Target: ' + duration(pool.waitTarget)}</p></div></div>
        <Link to="/try-a-change" className={buttonVariants({ variant: 'outline', size: 'sm' })}>Preview a change <ChevronRight aria-hidden="true" /></Link>
      </Card>
      {updateAvailable && <Card className="flex-row flex-wrap items-center justify-between gap-3 rounded-xl p-3.5 shadow-xs sm:px-4">
        <div className="flex min-w-0 items-start gap-2.5"><Download aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" /><div><h2 className="text-sm font-semibold">Newer sample release: {sampleUpdate.newer}</h2><p className="mt-0.5 text-xs text-muted-foreground">You run the update on your machines. Nothing starts from here.</p></div></div>
        <a href="https://github.com/swenor-consulting/muster/blob/main/README.md#upgrade-a-joined-pool" target="_blank" rel="noreferrer" className={buttonVariants({ variant: 'outline', size: 'sm' })}>Update instructions <ExternalLink aria-hidden="true" /></a>
      </Card>}
      <Card className="min-w-0 gap-0 overflow-hidden rounded-xl py-0 shadow-xs">
        <div className="flex flex-wrap items-center gap-2.5 p-3.5 sm:px-4">
          <div className="relative min-w-32 basis-40 grow sm:max-w-64">
            <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input type="search" aria-label="Search machines" placeholder="Search machines…" className="h-9 bg-card pl-8 text-base sm:text-sm" spellCheck={false} value={query} onChange={(event) => setQuery(event.target.value)} />
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button variant="outline" className="h-9" aria-label={'Filter machine state: ' + filter}>{filter}<ChevronDown aria-hidden="true" className="text-muted-foreground" /></Button></DropdownMenuTrigger>
            <DropdownMenuContent align="start"><DropdownMenuRadioGroup value={filter} onValueChange={setFilter}>
              {filters.map((option) => <DropdownMenuRadioItem key={option} value={option}>{option}</DropdownMenuRadioItem>)}
            </DropdownMenuRadioGroup></DropdownMenuContent>
          </DropdownMenu>
          <p className="ml-auto text-xs whitespace-nowrap text-muted-foreground" role="status">{visible.length} {visible.length === 1 ? 'machine' : 'machines'}</p>
        </div>
        <Table aria-label={'Machines in ' + pool.name}>
          <TableHeader className="border-t bg-muted/50">
            <TableRow className="text-xs">
              <TableHead scope="col" className="pl-3.5 sm:pl-4">Machine</TableHead>
              <TableHead scope="col">State</TableHead>
              <TableHead scope="col" className="hidden sm:table-cell">Jobs</TableHead>
              <TableHead scope="col" className="hidden min-[440px]:table-cell">Memory</TableHead>
              <TableHead scope="col" className="hidden lg:table-cell">Version</TableHead>
              <TableHead scope="col" className="w-9 pr-3.5 sm:pr-4"><span className="sr-only">Details</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visible.map((machine) => (
              <TableRow key={machine.id}>
                <TableCell className="py-2.5 pl-3.5 sm:pl-4">
                  <button type="button" className="flex max-w-full items-center gap-2.5 rounded-md text-left hover:text-good" onClick={(event) => { opener.current = event.currentTarget; setDetails(machine.id); }}>
                    <span className="hidden size-8 shrink-0 place-items-center rounded-md bg-muted text-muted-foreground min-[365px]:grid"><Server aria-hidden="true" className="size-4" strokeWidth={1.7} /></span>
                    <span className="min-w-0">
                      <span className="block font-semibold">{machine.name}</span>
                      <span className="block text-xs text-muted-foreground">{machine.id === pool.main ? 'Main machine' : machine.processors + ' processors'}</span>
                    </span>
                  </button>
                </TableCell>
                <TableCell><MachineState state={machine.state} /></TableCell>
                <TableCell className="hidden text-xs tabular-nums sm:table-cell">{machine.jobs ?? 'Not reported'}</TableCell>
                <TableCell className="hidden min-w-24 max-w-36 min-[440px]:table-cell">
                  {machine.memory ? <div className="max-w-32 space-y-1 text-xs tabular-nums"><span>{machine.memory.inUse} / {machine.memory.total} GB</span><MemoryBar memory={machine.memory} /></div> : <span className="text-xs text-muted-foreground">Not measured</span>}
                </TableCell>
                <TableCell className="hidden text-xs text-muted-foreground tabular-nums lg:table-cell">{machine.version ?? 'Not reported'}</TableCell>
                <TableCell className="pr-3.5 text-right sm:pr-4">
                  {problems.some((problem) => problem.condition === 'machine-missing' && problem.machineId === machine.id) ? <Link to={'/problems?machine=' + machine.id} aria-label={'See problem for ' + machine.name} className={cn(buttonVariants({ variant: 'ghost', size: 'icon' }), 'size-8 text-attention')}><CircleAlert aria-hidden="true" className="size-4" /></Link>
                    : <ChevronRight className="ml-auto size-4 text-muted-foreground" aria-hidden="true" />}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {!visible.length && <div className="grid justify-items-center gap-2 border-t px-4 py-8 text-center">
          <Search aria-hidden="true" className="mb-1 size-5 text-muted-foreground" />
          <p className="font-semibold">No matching machines</p>
          <Button variant="ghost" size="sm" onClick={() => { setQuery(''); setFilter(filters[0]); }}><X aria-hidden="true" />Clear filters</Button>
        </div>}
      </Card>
      <Sheet open={!!details} onOpenChange={(open) => { if (!open) setDetails(null); }}>
        <SheetContent className="w-full max-w-[100vw] gap-0 sm:max-w-[30rem]" onCloseAutoFocus={(event) => { event.preventDefault(); opener.current?.focus(); }}>
          {details && <MachineDetails machine={details} pool={pool} onChange={onChange} />}
        </SheetContent>
      </Sheet>
    </>
  );
}
