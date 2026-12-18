import { useState, type ReactNode } from 'react';
import { ChevronDown, CircleAlert, Clock3, ExternalLink, ListTodo } from 'lucide-react';
import { MemoryBar, PageHeader, PoolStrip } from '@/components/common';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { duration, type Pool } from '@/demo';
import { namedWaits, pictureFor, pictureNames, recentReceipts, runningJobs, starting, unnamedWaits, type Job, type Picture } from '@/board';

export function PictureMenu({ onPicture }: { onPicture: (picture: Picture) => void }) {
  return <DropdownMenu>
    <DropdownMenuTrigger asChild><Button variant="outline">Preview a picture <ChevronDown aria-hidden="true" /></Button></DropdownMenuTrigger>
    <DropdownMenuContent align="end">{(Object.keys(pictureNames) as Picture[]).map((picture) => <DropdownMenuItem key={picture} onSelect={() => onPicture(picture)}>{pictureNames[picture]}</DropdownMenuItem>)}</DropdownMenuContent>
  </DropdownMenu>;
}

export function PictureStatus({ pool, picture }: { pool: Pool; picture: Picture }) {
  const stale = picture === 'stale';
  const Icon = picture === 'current' ? Clock3 : CircleAlert;
  return <>
    <PoolStrip pool={stale && !pool.stale ? { ...pool, stale: true, freshness: 'at 09:42' } : pool} />
    <p role="status" className="flex items-start gap-2 text-sm text-muted-foreground"><Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />{stale ? 'Showing the last picture from ' + pool.main + ' at 09:42. No newer picture.' : picture === 'current' ? 'Sample picture from ' + pool.main + ' · read 4 s ago.' : 'No answer from ' + pool.main + '. These details are not known.'}</p>
  </>;
}

export function BoardCard({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return <Card className="min-w-0 gap-0 overflow-hidden rounded-xl py-0 shadow-xs">
    <div className="border-b px-4 py-3.5 sm:px-5"><h2 className="font-semibold tracking-tight">{title}</h2>{note && <p className="mt-0.5 text-xs text-muted-foreground">{note}</p>}</div>
    {children}
  </Card>;
}

export function FinishedTable({ records, details = false }: { records: Job[]; details?: boolean }) {
  if (!records.length) return <p className="p-4 text-sm text-muted-foreground">The pool’s sample records hold none for this view.</p>;
  return <Table aria-label="Jobs the pool saw finish">
    <TableHeader><TableRow className="bg-muted/40 text-xs">
      <TableHead scope="col" className="pl-4">Job</TableHead><TableHead scope="col">Result</TableHead>
      <TableHead scope="col" className="hidden sm:table-cell">Job size</TableHead>
      <TableHead scope="col" className="hidden md:table-cell">Machine</TableHead>
      {details && <><TableHead scope="col" className="hidden sm:table-cell">Waited</TableHead><TableHead scope="col" className="hidden md:table-cell">Took</TableHead></>}
    </TableRow></TableHeader>
    <TableBody>{records.map((record) => <TableRow key={record.id}>
      <TableCell className="py-2.5 pl-4 whitespace-normal"><span className="block font-medium">{record.name}</span><span className="block text-xs text-muted-foreground">{record.repository} · {record.workflow}</span>
        <span className="block text-xs text-muted-foreground sm:hidden">{record.size}</span>
        {details && record.file && <a className={buttonVariants({ variant: 'ghost', size: 'sm' }) + ' -ml-2 mt-1 text-good'} href={record.file} target="_blank" rel="noreferrer">Open the file on GitHub <ExternalLink aria-hidden="true" /></a>}
      </TableCell>
      <TableCell className="whitespace-normal"><Badge variant="outline" className={record.result === 'Passed' ? 'bg-accent text-good' : record.result === 'Failed' ? 'bg-danger-surface text-destructive' : 'text-muted-foreground'}>{record.result}</Badge>{details && record.memoryNotice && <span className="mt-1 block max-w-36 text-xs text-muted-foreground">Machine reported the job’s container as out of memory.</span>}</TableCell>
      <TableCell className="hidden text-xs sm:table-cell">{record.size}</TableCell><TableCell className="hidden text-xs md:table-cell">{record.machine}</TableCell>
      {details && <><TableCell className="hidden text-xs sm:table-cell">{record.wait === null ? 'Not reported' : duration(record.wait)}</TableCell><TableCell className="hidden text-xs md:table-cell">{record.duration === null ? 'Not reported' : duration(record.duration)}</TableCell></>}
    </TableRow>)}</TableBody>
  </Table>;
}

export function Jobs({ pool }: { pool: Pool }) {
  const [selected, setSelected] = useState<Picture>('current');
  const picture = pictureFor(pool, selected);
  const stillWorking = (id: string) => pool.machines.some((machine) => machine.id === id && !machine.drained);
  const running = runningJobs.filter((job) => stillWorking(job.machine));
  const startingNow = starting.filter((job) => stillWorking(job.machine));
  return <>
    <PageHeader title="Jobs now" summary="See what is waiting, starting and running in this pool." action={<PictureMenu onPicture={setSelected} />} />
    <PictureStatus pool={pool} picture={picture} />
    {picture === 'unavailable' ? <BoardCard title="Job details not known"><p className="p-4 text-sm text-muted-foreground">The pool strip shows the check-in. There’s no job list to show from this read.</p></BoardCard> : <>
      <div className="grid min-w-0 items-start gap-4 xl:grid-cols-2">
        <BoardCard title="Waiting for the pool" note="How long the pool has seen each wait, not the job’s wait time at GitHub.">
          <ul className="divide-y">{unnamedWaits.map((row) => <li key={row.id} className="space-y-1 px-4 py-3 sm:px-5">
            <div className="flex flex-wrap justify-between gap-2 text-sm"><span className="font-medium">A job we cannot name yet</span><Badge variant="outline">{duration(row.wait)} waiting</Badge></div>
            <p className="text-xs text-muted-foreground">{row.size} · {row.reason ?? 'Reason not known.'}</p>
            <p className="text-xs text-muted-foreground">{row.estimate && row.estimate.runs >= 5 ? 'Likely to start in ' + duration(row.estimate.seconds) + ' · ' + row.estimate.runs + ' recorded jobs of this size in the last ' + row.estimate.days + ' days.' : 'No estimate yet.'}</p>
          </li>)}</ul>
        </BoardCard>
        <BoardCard title="Waiting at GitHub" note="Queue read at 09:41. The two waiting lists may include the same job; they aren’t matched.">
          <ul className="divide-y">{namedWaits.map((row) => <li key={row.id} className="flex flex-wrap items-start justify-between gap-2 px-4 py-3 sm:px-5"><div><p className="text-sm font-medium">{row.name}</p><p className="mt-0.5 text-xs text-muted-foreground">{row.repository} · {row.branch} · PR #{row.pull}</p></div><Badge variant="outline">{row.size}</Badge></li>)}</ul>
        </BoardCard>
      </div>
      <div className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <BoardCard title="Running" note="Memory measured and held for the jobs in this picture.">
          {running.length ? <ul className="divide-y">{running.map((job) => <li key={job.id} className="grid gap-2 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(8rem,0.65fr)] sm:items-center sm:px-5"><div><p className="text-sm font-medium">{job.name}</p><p className="text-xs text-muted-foreground">{job.repository} · {job.machine} · {job.size}</p></div><div className="space-y-1 text-xs text-muted-foreground">{job.measured === null ? 'Not measured · ' + job.held + ' GB held' : <>{job.measured} / {job.held} GB held<MemoryBar memory={{ inUse: job.measured, held: job.held, total: job.held }} /></>}</div></li>)}</ul> : <p className="px-4 py-3 text-xs text-muted-foreground">No running jobs in this picture.</p>}
        </BoardCard>
        <BoardCard title="Starting" note="A job size can be known before the job’s name.">
          {startingNow.length ? <ul>{startingNow.map((job) => <li key={job.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-5"><span className="flex items-center gap-2 text-sm font-medium"><ListTodo aria-hidden="true" className="size-4 text-muted-foreground" />{job.size}</span><span className="text-xs text-muted-foreground">{duration(job.time)} starting</span></li>)}</ul> : <p className="px-4 py-3 text-xs text-muted-foreground">No starting jobs in this picture.</p>}
        </BoardCard>
      </div>
      <BoardCard title="Finished in the ten minutes before the answer" note="Latest first. A job that ended just before the pool answered can be missing."><FinishedTable records={recentReceipts} /></BoardCard>
    </>}
  </>;
}
