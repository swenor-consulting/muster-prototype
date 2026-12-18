import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowDownRight, ArrowLeft, ArrowRight, Check, ChevronDown, CircleAlert, Copy, Github, KeyRound, Layers2, LockKeyhole, Moon, Play, Server, Sun, Workflow } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Feedback, PageHeader } from '@/components/common';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import type { Machine } from '@/demo';
import { useTheme } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { createSetupState, SetupFlow, type SetupState } from './add-machine';

const sampleMachine: Machine = { id: 'spruce-01', name: 'spruce-01', state: 'Ready', processors: 8, memory: null, jobs: null, version: null, room: [] };
const readme = 'https://github.com/swenor-consulting/muster/blob/main/README.md';
const workflowLine = 'runs-on: spruce-2c-4g';
const permissions = [
  ['Organization', 'Self-hosted runners', 'Read and write'],
  ['Repository', 'Actions', 'Read'],
  ['Repository', 'Metadata', 'Read'],
];

type GitHub = 'not-started' | 'waiting' | 'returned' | 'expired' | 'forwarded' | 'reporting-only' | 'removed';
type Job = 'waiting' | 'not-reported' | 'not-current' | 'passed' | 'failed';
export type FirstVisitState = { setup: SetupState; github: GitHub; job: Job };
export function createFirstVisit(): FirstVisitState {
  return { setup: createSetupState(), github: 'not-started', job: 'waiting' };
}

function Step({ number, title, status, good = false, children }: { number: number; title: string; status: string; good?: boolean; children: ReactNode }) {
  return <Card className="min-w-0 gap-4 rounded-xl px-4 py-4 shadow-xs sm:px-5 sm:py-5">
    <div className="flex min-w-0 items-center gap-2.5">
      <span className={cn('grid size-7 shrink-0 place-items-center rounded-lg bg-muted text-xs font-semibold text-muted-foreground', good && 'bg-accent text-good')} aria-hidden="true">{good ? <Check className="size-4" /> : number}</span>
      <h2 className="min-w-0 flex-1 text-[0.9375rem] font-semibold tracking-tight">{title}</h2>
      <Badge variant="outline" className={cn('text-muted-foreground', good && 'bg-accent text-good')}>{status}</Badge>
    </div>
    {children}
  </Card>;
}

function Permissions() {
  return <Sheet>
    <SheetTrigger asChild><Button variant="ghost" size="sm" className="justify-start px-1 text-good"><KeyRound aria-hidden="true" />GitHub App permissions</Button></SheetTrigger>
    <SheetContent className="w-full max-w-[100vw] gap-0 sm:max-w-[29rem]">
      <SheetHeader className="border-b p-5 pr-12 sm:p-6 sm:pr-14">
        <SheetTitle>GitHub App permissions</SheetTitle>
        <SheetDescription>Compare these with the permissions on GitHub before installing.</SheetDescription>
      </SheetHeader>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5 sm:p-6">
        <dl className="divide-y overflow-hidden rounded-xl border bg-card">
          {permissions.map(([scope, name, access]) => <div key={name} className="flex items-center justify-between gap-3 p-3.5">
            <dt><span className="block text-xs text-muted-foreground">{scope}</span><span className="block font-medium">{name}</span></dt>
            <dd className="shrink-0 text-xs tabular-nums text-muted-foreground">{access}</dd>
          </div>)}
        </dl>
        <p className="text-xs leading-relaxed text-muted-foreground">For this sample organization, Contents access is not requested. The App’s private key stays on the main machine.</p>
        <p className="text-xs leading-relaxed text-muted-foreground">Muster does not ask you to paste your GitHub password, tokens or App private key.</p>
      </div>
      <div className="border-t p-4"><Feedback screen="GitHub App permissions" /></div>
    </SheetContent>
  </Sheet>;
}

function GitHubStep({ available, status, onChange }: { available: boolean; status: GitHub; onChange: (status: GitHub) => void }) {
  const waiting = status === 'waiting' || status === 'returned';
  const recover = status === 'expired' || status === 'reporting-only';
  return <Step number={2} title="Connect GitHub" status={!available || status === 'not-started' ? 'Not started' : waiting ? 'Waiting' : recover ? 'Needs attention' : 'Review'}>
    {!available ? <p className="text-sm text-muted-foreground">Add the first machine to open this step.</p> : <div className="space-y-3">
      {status === 'not-started' && <p className="text-sm text-muted-foreground">Review the permissions before continuing to the sample GitHub screen.</p>}
      {waiting && <div className="rounded-lg border bg-muted/50 p-3">
        <p className="font-medium">Waiting for you to finish setup on GitHub.</p>
        <p className="mt-1 text-xs text-muted-foreground">{status === 'returned' ? 'Returning from GitHub does not tell Muster whether setup finished.' : 'This is a sample GitHub screen. Nothing is installed.'}</p>
      </div>}
      {recover && <div className="space-y-1.5 rounded-lg border border-attention-border bg-attention-surface p-3">
        <p className="flex items-start gap-1.5 font-medium text-attention"><CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />{status === 'expired' ? 'Muster could not confirm GitHub setup.' : 'This pool can report jobs but can’t create an App here.'}</p>
        {status === 'expired' ? <a className="text-xs font-medium text-good underline underline-offset-2" href={readme + '#link-an-installed-pool-to-muster-hosted'} target="_blank" rel="noreferrer">See the README’s recovery steps</a>
          : <p className="text-xs text-muted-foreground">If you removed and reinstalled an existing App, update its installation ID before reconciling. <a className="font-medium text-good underline underline-offset-2" href={readme + '#let-install-create-the-organization-app'} target="_blank" rel="noreferrer">See the README’s reinstall steps</a>.</p>}
      </div>}
      {status === 'forwarded' && <p className="text-sm text-muted-foreground">Muster sent GitHub’s response to the main machine. That does not confirm the App is installed.</p>}
      {status === 'removed' && <p className="text-sm text-muted-foreground">The sample App was removed. It does not change the jobs the pool already ran.</p>}
      {status === 'not-started' && <Permissions />}
      <div className="flex flex-wrap items-center gap-2">
        {(status === 'not-started' || status === 'expired') && <Button size="sm" onClick={() => onChange('waiting')}><Github aria-hidden="true" />{status === 'expired' ? 'Retry sample GitHub setup' : 'Preview GitHub setup'}</Button>}
        {status === 'waiting' && <Button size="sm" onClick={() => onChange('returned')}><ArrowLeft aria-hidden="true" />Return from sample GitHub</Button>}
        {status === 'returned' && <Button size="sm" onClick={() => onChange('forwarded')}><Play aria-hidden="true" />Preview GitHub response</Button>}
        {(status === 'not-started' || waiting) && <DropdownMenu>
          <DropdownMenuTrigger asChild><Button size="sm" variant="ghost">More GitHub examples <ChevronDown aria-hidden="true" /></Button></DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            {waiting && <DropdownMenuItem onSelect={() => onChange('expired')}>Show a setup that timed out</DropdownMenuItem>}
            <DropdownMenuItem onSelect={() => onChange('reporting-only')}>Show a pool that only reports</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>}
        {status === 'reporting-only' && <Button size="sm" variant="ghost" onClick={() => onChange('not-started')}>Back to standard example</Button>}
      </div>
    </div>}
  </Step>;
}

function JobStep({ github, job, onJob, onAppRemoved }: { github: GitHub; job: Job; onJob: (job: Job) => void; onAppRemoved: () => void }) {
  const [copy, setCopy] = useState<'copied' | 'failed'>();
  const finished = job === 'passed' || job === 'failed';
  const canShowJob = github === 'forwarded';
  async function copyLine() {
    try {
      await navigator.clipboard.writeText(workflowLine);
      setCopy('copied');
    } catch { setCopy('failed'); }
  }
  return <Step number={3} title="First job" good={finished} status={finished ? 'Reported' : job === 'not-reported' ? 'Not reported' : canShowJob ? 'Waiting' : 'Not started'}>
    <div className="min-w-0 space-y-3">
      {finished ? <>
        <p className="text-sm font-semibold">Your pool has run jobs</p>
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/50 p-3">
          <span><span className="block font-medium">Build and test</span><span className="block text-xs text-muted-foreground">willow-labs / web</span></span>
          <Badge className={job === 'passed' ? 'bg-accent text-good' : 'bg-danger-surface text-destructive'}>{job === 'passed' ? 'Passed' : 'Failed'}</Badge>
        </div>
        {github !== 'removed' && <Button size="sm" variant="ghost" className="px-1 text-muted-foreground" onClick={onAppRemoved}>Preview after removing the sample App</Button>}
      </> : job === 'not-reported' ? <p className="text-sm text-muted-foreground">The pool didn’t report whether a job has run.</p>
        : !canShowJob ? <p className="text-sm text-muted-foreground">{github === 'reporting-only' ? 'Muster Hosted has no job size to suggest for this pool.' : 'Muster Hosted shows a sample job size after it forwards GitHub’s response and gets a current report.'}</p>
        : job === 'not-current' ? <div className="text-sm"><p className="font-medium">No recent report from your main machine.</p><p className="mt-1 text-xs text-muted-foreground">Last reported size: spruce-2c-4g</p></div>
        : <>
          <div><p className="text-sm font-semibold">Waiting for your first job</p><p className="mt-0.5 text-xs text-muted-foreground">Use a job size from the latest report in your GitHub Actions workflow.</p></div>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted px-3 py-2"><code className="min-w-0 break-all text-xs">{workflowLine}</code><Button size="sm" variant="outline" onClick={copyLine}><Copy aria-hidden="true" />{copy === 'copied' ? 'Copied' : 'Copy sample line'}</Button></div>
          {copy === 'failed' && <p role="status" className="text-xs text-muted-foreground">Couldn’t copy. Select the sample line to copy it.</p>}
          <Button size="sm" onClick={() => onJob('passed')}><Play aria-hidden="true" />Preview completed job</Button>
        </>}
      {!finished && (canShowJob || github === 'reporting-only') && <DropdownMenu>
        <DropdownMenuTrigger asChild><Button size="sm" variant="ghost" className="px-1">More job examples <ChevronDown aria-hidden="true" /></Button></DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuItem onSelect={() => onJob('failed')}>Show a job that failed</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => onJob('not-reported')}>Show a missing job report</DropdownMenuItem>
          {canShowJob && <DropdownMenuItem onSelect={() => onJob('not-current')}>Show an older pool report</DropdownMenuItem>}
          {job !== 'waiting' && <DropdownMenuItem onSelect={() => onJob('waiting')}>Back to waiting</DropdownMenuItem>}
        </DropdownMenuContent>
      </DropdownMenu>}
    </div>
  </Step>;
}

export function FirstVisit({ state, onSetup, onGitHub, onJob }: { state: FirstVisitState; onSetup: (setup: SetupState) => void; onGitHub: (status: GitHub) => void; onJob: (status: Job) => void }) {
  const added = state.setup.phase === 'done';
  return <JourneyShell screen="First visit">
    <PageHeader title="First visit" summary="Set up the first machine for Spruce, a separate sample pool." action={<Link className={buttonVariants({ variant: 'outline', size: 'sm' })} to="/settings"><ArrowLeft aria-hidden="true" />Back to Settings</Link>} />
    <div className="grid items-start gap-4 sm:gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
      <Step number={1} title="Add your first machine" good={added} status={added ? 'Added' : state.setup.phase === 'playing' ? 'Setting up' : 'Waiting'}>
        <SetupFlow mode="first" machine={sampleMachine} poolName="Spruce" state={state.setup} onState={onSetup} />
      </Step>
      <div className="grid min-w-0 gap-4 sm:gap-5">
        <GitHubStep available={added} status={state.github} onChange={onGitHub} />
        <JobStep github={state.github} job={state.job} onJob={onJob} onAppRemoved={() => onGitHub('removed')} />
      </div>
    </div>
  </JourneyShell>;
}

function JourneyShell({ children, screen, centered = false }: { children: ReactNode; screen: string; centered?: boolean }) {
  const { dark, toggleTheme } = useTheme();
  const main = useRef<HTMLElement>(null);
  useLayoutEffect(() => { document.title = screen + ' · Muster'; main.current?.focus(); window.scrollTo(0, 0); }, [screen]);
  return <div className="grid min-h-dvh grid-cols-1 grid-rows-[auto_1fr]">
    <header className="sticky top-0 z-30 flex min-h-14 items-center justify-between gap-1.5 border-b bg-background/95 px-3 backdrop-blur-md sm:gap-2 sm:px-8">
      <Link to="/" className="flex items-center gap-2 font-semibold"><span className="grid size-7 place-items-center rounded-lg bg-primary text-primary-foreground"><Layers2 aria-hidden="true" className="size-4" /></span>Muster</Link>
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <Badge variant="outline" className="bg-secondary text-muted-foreground">Prototype</Badge>
        <Button size="icon" variant="ghost" className="size-8 sm:size-9" aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} onClick={toggleTheme}>{dark ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}</Button>
        <Feedback screen={screen} compact />
      </div>
    </header>
    <main ref={main} tabIndex={-1} className={cn('grid min-w-0 px-4 py-6 focus:outline-none sm:px-8 sm:py-8', centered ? 'place-items-center' : 'mx-auto w-full max-w-[74rem] content-start gap-5')}>{children}</main>
  </div>;
}

export function FirstVisitAccount({ inactive }: { inactive: boolean }) {
  const title = inactive ? 'Account not active' : 'Sign in to Muster';
  return <JourneyShell screen={inactive ? 'Account not active' : 'Sample sign-in'} centered>
      <Card className="w-full max-w-sm gap-4 p-5 shadow-xs sm:p-6">
        <span className="grid size-10 place-items-center rounded-lg bg-accent text-good">{inactive ? <LockKeyhole aria-hidden="true" className="size-5" /> : <Server aria-hidden="true" className="size-5" />}</span>
        <div><h1 className="text-2xl font-semibold tracking-tight">{title}</h1><p className="mt-1.5 text-sm text-muted-foreground">{inactive ? 'This sample account can’t add a machine until it’s activated.' : 'Use a sample account. No GitHub sign-in is started.'}</p></div>
        <div className="grid gap-2 border-t pt-4">
          <Link className={buttonVariants()} to="/first-visit">{inactive ? <ArrowRight aria-hidden="true" /> : <Github aria-hidden="true" />}{inactive ? 'Use an active sample account' : 'Continue with sample GitHub'}</Link>
          {inactive ? null : <Link className={buttonVariants({ variant: 'outline' })} to="/first-visit/inactive">Use an inactive sample account</Link>}
          <Link className={buttonVariants({ variant: 'ghost' })} to="/">Back to Overview</Link>
        </div>
      </Card>
  </JourneyShell>;
}

export function Settings() {
  return <>
    <PageHeader title="Settings" summary="Manage pool settings and explore a first visit in a separate sample account." />
    <Card className="w-full max-w-xl gap-4 p-5 shadow-xs sm:p-6">
      <div className="flex items-start gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-good"><Workflow aria-hidden="true" className="size-5" /></span><div><h2 className="font-semibold">First visit</h2><p className="mt-1 text-sm text-muted-foreground">Set up a first machine and see what happens before the first job.</p></div></div>
      <div className="flex flex-wrap gap-2 border-t pt-4">
        <Link className={buttonVariants({ size: 'sm' })} to="/first-visit">Preview first visit <ArrowRight aria-hidden="true" /></Link>
        <Link className={buttonVariants({ variant: 'ghost', size: 'sm' })} to="/first-visit/sign-in">Preview sign-in <ArrowDownRight aria-hidden="true" /></Link>
      </div>
    </Card>
  </>;
}
