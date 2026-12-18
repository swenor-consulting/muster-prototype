import { useEffect } from 'react';
import { Check, ChevronDown, CircleAlert, CircleHelp, Inbox, Play } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { Feedback, PageHeader, PoolStrip } from '@/components/common';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import type { Pool } from '@/demo';
import { cn } from '@/lib/utils';
import { evidenceCopy, exampleNames, openProblems, problemKey, type Example, type Problem } from '@/report';

export function problemDetails(problem: Problem) {
  const { condition, subject, first } = problem;
  switch (condition) {
    case 'main-missing': return {
      title: 'No recent report from your main machine',
      happened: 'Muster Hosted last heard from the main machine at ' + first + '.',
      unaffected: 'Losing touch with the site doesn’t stop jobs. The site can’t tell whether jobs are running now.',
      action: 'Check that your main machine is on and can reach the internet.',
      end: 'Muster Hosted hears from the main machine again.',
    };
    case 'machine-missing': return {
      title: 'No word from ' + subject,
      happened: 'The main machine hasn’t heard from ' + subject + '.',
      unaffected: 'This doesn’t stop any job on another machine.',
      action: 'Check that the machine is on and can reach the main machine.',
      end: 'The main machine hears from it again, or it is no longer in the pool.',
    };
    case 'size-fits-nowhere': return {
      title: subject + ' fits on no machine',
      happened: 'No machine in the pool can hold a job of this size.',
      unaffected: 'This doesn’t affect jobs of other sizes.',
      action: 'Change the size, or add a machine that it fits on.',
      end: 'A machine can hold this size, or the pool no longer has it.',
    };
    case 'similar-size': return {
      title: 'Did you mean 4c-16g?',
      happened: 'A reported waiting job asked for ' + subject + ', a size this pool doesn’t have.',
      unaffected: 'This doesn’t stop jobs of sizes the pool has.',
      action: 'Check the size name in the workflow. Muster can’t tell which size was intended.',
      end: 'A read covering the job’s repository no longer shows it, or a day passes without seeing it.',
    };
  }
}

function ProblemCard({ problem, evidence, onDismiss }: { problem: Problem; evidence?: string; onDismiss: (subject: string) => void }) {
  const words = problemDetails(problem);
  const question = problem.condition === 'similar-size';
  const Icon = question ? CircleHelp : CircleAlert;
  return <Card id={problem.machineId && 'problem-' + problem.machineId} className="min-w-0 scroll-mt-24 gap-0 rounded-xl py-0 shadow-xs">
    <div className="flex flex-wrap items-start gap-3 p-4 sm:p-5">
      <span className={cn('grid size-9 shrink-0 place-items-center rounded-lg', question ? 'bg-muted text-muted-foreground' : 'bg-danger-surface text-destructive')}><Icon className="size-[18px]" aria-hidden="true" /></span>
      <div className="min-w-0 flex-1">
        <h3 className="font-semibold tracking-tight">{words.title}</h3>
        <p className="mt-0.5 text-xs text-muted-foreground">{problem.condition === 'main-missing' ? 'Last check-in' : 'First reported'} {problem.first}{problem.condition !== 'main-missing' && ' · Last reported ' + problem.last}</p>
      </div>
      <Badge variant="outline" className={question ? 'bg-muted text-muted-foreground' : 'bg-danger-surface text-destructive'}>{question ? 'Question' : 'Open problem'}</Badge>
    </div>
    <dl className="grid gap-x-6 gap-y-3 border-t px-4 py-4 text-sm sm:grid-cols-3 sm:px-5">
      <div><dt className="font-medium">What happened</dt><dd className="mt-1 text-muted-foreground">{words.happened}</dd></div>
      <div><dt className="font-medium">What still works</dt><dd className="mt-1 text-muted-foreground">{words.unaffected}</dd></div>
      <div><dt className="font-medium">What to do</dt><dd className="mt-1 text-muted-foreground">{words.action}</dd></div>
    </dl>
    <div className="flex flex-wrap items-center justify-between gap-2 border-t bg-muted/40 px-4 py-3 text-xs text-muted-foreground sm:px-5">
      <span><span className="font-medium text-foreground">Ends when: </span>{words.end}</span>
      {question && problem.subject && <Button size="sm" variant="outline" onClick={() => onDismiss(problem.subject!)}>Dismiss for {problem.subject}</Button>}
    </div>
    {evidence && <p className="border-t px-4 py-3 text-xs text-attention sm:px-5">{evidence} This problem stays open.</p>}
  </Card>;
}

export function Problems({ pool, onReport, onOverTarget, onDismiss }: { pool: Pool; onReport: (example: Example) => void; onOverTarget: () => void; onDismiss: (subject: string) => void }) {
  const report = pool.report;
  const open = openProblems(report);
  const ended = report.problems.filter((problem) => problem.ended).reverse();
  const evidence = evidenceCopy[report.evidence];
  const { search } = useLocation();
  useEffect(() => {
    const machine = new URLSearchParams(search).get('machine');
    if (machine) document.getElementById('problem-' + machine)?.scrollIntoView({ block: 'nearest' });
  }, [search, pool.id]);
  return <>
    <PageHeader title="Problems" summary={'What needs your attention in ' + pool.name + '.'} action={<div className="flex flex-wrap gap-2">
      <Button variant="outline" onClick={() => onReport('similar-size')}><Play aria-hidden="true" />Preview a similar size</Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Button variant="outline">Preview a report <ChevronDown aria-hidden="true" /></Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {!pool.stale && <DropdownMenuItem onSelect={onOverTarget}>A job waited over target</DropdownMenuItem>}
          {(Object.keys(exampleNames) as (keyof typeof exampleNames)[]).map((example) => <DropdownMenuItem key={example} onSelect={() => onReport(example)}>{exampleNames[example]}</DropdownMenuItem>)}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>} />
    <PoolStrip pool={pool} />
    <div className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="space-y-4">
        <section className="space-y-3" aria-label="Open problems">
          <h2 className="text-base font-semibold">Open problems</h2>
          {open.length ? open.map((problem) => {
            const note = problem.condition === 'similar-size' && report.queueIncomplete
              ? 'The last queue read did not cover this job’s repository.'
              : problem.condition !== 'main-missing' && (report.evidence !== 'unknown' || problem.condition === 'size-fits-nowhere') ? evidence : undefined;
            return <ProblemCard key={problemKey(problem)} problem={problem} evidence={note} onDismiss={onDismiss} />;
          })
            : <Card className="flex-row items-start gap-3 rounded-xl p-4 shadow-xs"><Inbox className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" /><p className="text-sm">{evidence ?? 'No open problems in the latest report.'}</p></Card>}
        </section>
        {ended.length > 0 && <section className="space-y-3" aria-label="Recently ended">
          <h2 className="text-base font-semibold">Recently ended</h2>
          <Card className="gap-0 divide-y rounded-xl py-0 shadow-xs">{ended.map((problem) => <div key={problemKey(problem) + ':' + problem.first} className="flex items-start gap-3 p-4">
            <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-good" />
            <div><h3 className="text-sm font-medium">{problemDetails(problem).title}</h3><p className="mt-0.5 text-xs text-muted-foreground">{problem.condition === 'main-missing' ? 'Last check-in' : 'First reported'} {problem.first} · Ended {problem.ended}</p></div>
          </div>)}</Card>
        </section>}
      </div>
      <Card className="gap-3 rounded-xl p-4 shadow-xs sm:p-5">
        <h2 className="font-semibold">What can show up here</h2>
        <p className="text-sm text-muted-foreground">Muster can miss jobs that ask for a size your pool doesn’t have. It only uses the queue information the pool already reads.</p>
        <Link className={buttonVariants({ variant: 'outline', size: 'sm' }) + ' self-start'} to="/messages">Manage messages</Link>
        <div className="border-t pt-3"><Feedback screen="Problems" /></div>
      </Card>
    </div>
  </>;
}
