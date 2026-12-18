import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, ChevronDown, CircleAlert, CircleCheck, Clock3, Copy, Play, Plus, Terminal } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Feedback } from '@/components/common';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { canRemoveAfterJob, nextSampleMachine, type Machine, type Pool, type Removal } from '@/demo';
import { cn } from '@/lib/utils';

const validity = 15 * 60 * 1000;
const commonSteps = ['Command used', 'Checked the machine', 'Joined the private network', 'Installed what jobs need'];
const stepsByMode = {
  first: [...commonSteps, 'Main machine checked in'],
  additional: [...commonSteps, 'Main machine confirmed', 'New machine reported it is ready'],
};
const stepTime = [370, 590, 750, 950, 690, 500];

export type SetupState = {
  command: { serial: number; expires: number };
  phase: 'waiting' | 'firewall' | 'playing' | 'done';
  step: number;
};
export function createSetupState(serial = 1): SetupState {
  return { command: { serial, expires: Date.now() + validity }, phase: 'waiting', step: 0 };
}
type SetupProps = { pool: Pool; onAdd: (machine: Machine) => void };
type SetupFlowProps = {
  mode: keyof typeof stepsByMode;
  machine: Machine;
  poolName: string;
  state: SetupState;
  onState: (state: SetupState) => void;
  onComplete?: (machine: Machine) => void;
};

export function AddMachine({ pool, onAdd, onRequestRemoval }: SetupProps & { onRequestRemoval: (record: Removal) => void }) {
  const [open, setOpen] = useState(false);
  const removalHeading = useRef<HTMLHeadingElement>(null);
  const removal = pool.removals[0];
  const cedar = pool.machines.find((machine) => machine.id === 'cedar-02');
  useEffect(() => {
    if (open && removal) removalHeading.current?.focus();
  }, [open, removal]);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild><Button className="h-9 shrink-0 rounded-lg px-3.5 font-semibold sm:h-10"><Plus aria-hidden="true" />Add New Machine</Button></SheetTrigger>
      <SheetContent className="w-full max-w-[100vw] gap-0 sm:max-w-[32rem]">
        <SheetHeader className="flex-row items-start gap-3 border-b p-5 pr-12 sm:p-6 sm:pr-14">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground"><Terminal aria-hidden="true" className="size-5" /></span>
          <div className="space-y-1">
            <SheetTitle className="text-[1.25rem] leading-tight font-semibold tracking-tight">Add New Machine</SheetTitle>
            <SheetDescription>Add a machine to {pool.name}.</SheetDescription>
          </div>
        </SheetHeader>
        {open && (removal ? <div className="space-y-3 p-5 sm:p-6">
          <h3 ref={removalHeading} tabIndex={-1} className="font-semibold focus:outline-none">Finish removing {removal.name} first</h3>
          <p className="text-sm text-muted-foreground">No new command for this pool until removal finishes in Your machines. Other pools and earlier commands aren’t affected.</p>
          <SheetClose asChild><Link className="inline-flex items-center gap-1.5 text-sm font-medium text-good underline underline-offset-2" to={'/removal?machine=' + removal.machineId}>Go to removal <ArrowRight aria-hidden="true" className="size-4" /></Link></SheetClose>
        </div> : pool.stale ? <div className="space-y-1 p-5 sm:p-6"><h3 className="font-semibold">No current report from {pool.main}</h3><p className="text-sm text-muted-foreground">A new machine needs the main machine online.</p></div> : <DrawerSetup pool={pool} onAdd={onAdd} />)}
        {open && !removal && cedar && canRemoveAfterJob(pool, cedar) && <div className="border-t px-5 py-2 sm:px-6">
          <Button size="sm" variant="ghost" className="px-1 text-good" onClick={() => onRequestRemoval({ machineId: cedar.id, name: cedar.name, choice: 'after-job' })}>Preview pending removal of {cedar.name}</Button>
        </div>}
        <SheetFooter className="mt-auto flex-row items-center justify-between gap-2 border-t px-5 py-3 sm:flex-row sm:px-6">
          <Feedback screen="Add New Machine" />
          <SheetClose asChild><Button variant="outline" size="sm">Close</Button></SheetClose>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

function DrawerSetup({ pool, onAdd }: SetupProps) {
  const [machine] = useState(() => nextSampleMachine(pool));
  const [state, setState] = useState(createSetupState);
  return (
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-5 pb-6 sm:px-6 sm:pt-6">
      <SetupFlow mode="additional" machine={machine} poolName={pool.name} state={state} onState={setState} onComplete={onAdd} />
    </div>
  );
}

export function SetupFlow({ mode, machine, poolName, state, onState, onComplete }: SetupFlowProps) {
  const { command, phase, step } = state;
  const steps = stepsByMode[mode];
  const [now, setNow] = useState(Date.now);
  const remaining = Math.max(0, Math.ceil((command.expires - now) / 1000));
  const [copy, setCopy] = useState<{ serial: number; state: 'copied' | 'failed' }>();
  const report = useRef<HTMLHeadingElement>(null);
  const commandText = '# curl -fsSL https://get.muster.invalid/v0.9.0 | sh -s -- SAMPLEONLY-' + String(command.serial).padStart(2, '0');
  const showingCommand = phase === 'waiting' || phase === 'firewall';
  const copyState = copy?.serial === command.serial ? copy.state : undefined;
  useEffect(() => {
    if (!showingCommand || remaining === 0) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [remaining === 0, showingCommand]);
  useEffect(() => {
    if (phase !== 'playing') return;
    const timer = window.setTimeout(() => {
      if (step < steps.length - 1) onState({ ...state, step: step + 1 });
      else {
        onState({ ...state, phase: 'done' });
        onComplete?.(machine);
      }
    }, stepTime[step]);
    return () => window.clearTimeout(timer);
  }, [machine, onComplete, onState, phase, state, step, steps]);
  useEffect(() => {
    if (phase !== 'waiting') report.current?.focus();
  }, [phase]);

  function renew() {
    const renewed = createSetupState(command.serial + 1);
    setNow(renewed.command.expires - validity);
    onState(renewed);
  }
  async function copyCommand() {
    try {
      await navigator.clipboard.writeText(commandText);
      setCopy({ serial: command.serial, state: 'copied' });
    } catch {
      setCopy({ serial: command.serial, state: 'failed' });
    }
  }
  function simulate() {
    onState({ ...state, step: 0, phase: 'playing' });
  }
  const headline = phase === 'done' ? 'Machine added' : phase === 'playing' ? 'Setting up ' + machine.name : phase === 'firewall' ? 'The firewall is off' : 'Waiting for the new machine';
  const canPlay = remaining > 0;
  return (
    <div className="min-w-0 space-y-5">
      {showingCommand && <section aria-labelledby="read-notice-heading" className="rounded-xl border bg-card px-3.5 py-3 text-xs leading-relaxed sm:px-4">
        <h2 id="read-notice-heading" className="font-semibold">What Muster reads</h2>
        <p className="mt-1 text-muted-foreground">Hosted currently reads Finished jobs and Usage after GitHub setup, while the owner is signed in and viewing History or Job sizes, if the owner allowed those reads and the pool verified its GitHub App installation.</p>
        <p className="mt-2 text-muted-foreground">The live board notice names:</p>
        <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-muted-foreground">
          <li>Repository, workflow and job names for finished and running jobs.</li>
          <li>How long jobs waited: each job, all jobs together and by job size.</li>
          <li>Planned GitHub queue view: repository, job name, branch and pull request number for jobs waiting at GitHub.</li>
        </ul>
        <p className="mt-2 text-muted-foreground">The planned Room read needs the owner’s approval for these additional details:</p>
        <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-muted-foreground">
          <li>Which machine each running job is on, its job size, and the memory it holds and uses.</li>
          <li>The wait target, and each waiting or starting entry’s size, time spent waiting and whether it is over target, even when the job has no name yet.</li>
          <li>How much memory and how many processors each machine has, holds for jobs and other work, uses and has free; how many workloads lack a fresh measurement; and which machines take no new jobs.</li>
        </ul>
      </section>}
      {showingCommand ? (
        <section aria-labelledby="sample-command-heading" className="space-y-3">
          <div>
            <h2 id="sample-command-heading" className="font-semibold">1. Copy the sample command</h2>
            <p className="mt-1 text-xs text-muted-foreground">In Muster, you paste one command on the new machine.</p>
            <details className="mt-2 rounded-lg border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
              <summary className="cursor-pointer font-medium text-foreground">What this machine needs</summary>
              <p className="mt-2">Ubuntu 24.04 LTS or newer, administrator access, and a directory only you can write to.</p>
              <p className="mt-1.5">{mode === 'first' ? 'For first GitHub App setup, use a physical machine or a virtual machine with hardware virtualization.' : 'Turn on the firewall. Use a hostname no longer than 63 characters and a machine without an existing Kubernetes installation.'}</p>
              <a className="mt-1.5 inline-block font-medium text-good underline underline-offset-2" href={'https://github.com/swenor-consulting/muster/blob/main/README.md#' + (mode === 'first' ? 'add-a-main-machine-from-muster-hosted' : 'worker-prerequisites')} target="_blank" rel="noreferrer">Read the full prerequisites</a>
            </details>
          </div>
          <div className="space-y-3 rounded-xl border bg-card p-3.5">
            <div className="flex items-center justify-between gap-2">
              <Badge variant="secondary" className="font-medium text-muted-foreground">Sample only</Badge>
              <Button variant="outline" size="sm" disabled={!canPlay} onClick={copyCommand} aria-label="Copy sample command">
                {copyState === 'copied' && canPlay ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
                {copyState === 'copied' && canPlay ? 'Copied' : 'Copy'}
              </Button>
            </div>
            <pre className="overflow-auto rounded-lg bg-secondary px-3 py-2.5 font-mono text-xs leading-relaxed" tabIndex={0}><code>{commandText}</code></pre>
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
              <span className="text-xs text-muted-foreground" role="timer">{canPlay ? 'Works once · ' + Math.floor(remaining / 60) + ' min ' + String(remaining % 60).padStart(2, '0') + ' s left' : 'Sample command expired'}</span>
              <Button variant="ghost" size="sm" className="h-7 px-1.5 text-xs text-good" onClick={renew}>Make a new command</Button>
            </div>
            <span role="status" className={cn('text-xs', copyState !== 'failed' && 'sr-only')}>
              {copyState === 'copied' ? 'Sample command copied. Setup has not started.' : copyState === 'failed' ? 'Couldn’t copy. Select the sample command to copy it.' : ''}
            </span>
          </div>
        </section>
      ) : <p className="flex items-center gap-2 text-xs text-muted-foreground"><Check aria-hidden="true" className="size-4 text-good" />Sample command used on {machine.name}.</p>}
      <section aria-labelledby="setup-heading" className="space-y-3">
        <h2 id="setup-heading" className="font-semibold">2. Watch it set up</h2>
        <div className={cn('rounded-xl border bg-card p-3.5 sm:p-4', phase === 'firewall' && 'border-attention-border bg-attention-surface', phase === 'done' && 'bg-accent')}>
          <div className="flex items-start gap-3">
            <span className={cn('grid size-8 shrink-0 place-items-center rounded-full bg-secondary text-muted-foreground', phase === 'done' && 'bg-card text-good', phase === 'firewall' && 'bg-attention-icon text-attention')}>
              {phase === 'done' ? <CircleCheck aria-hidden="true" className="size-4" /> : phase === 'firewall' ? <CircleAlert aria-hidden="true" className="size-4" /> : <Clock3 aria-hidden="true" className="size-4" />}
            </span>
            <div className="min-w-0 flex-1">
              <h3 ref={report} tabIndex={-1} className="leading-5 font-semibold focus:outline-none">{headline}</h3>
              {phase === 'waiting' && <p className="mt-0.5 text-xs text-muted-foreground">The sample command won’t run anything.</p>}
              {phase === 'firewall' && <div className="mt-1 space-y-1.5 text-xs leading-relaxed text-muted-foreground">
                <p>The command is unused. If you connect remotely, allow your SSH port before turning the firewall on so you don’t lose access.</p>
                <a className="font-medium text-good underline underline-offset-2" href="https://github.com/swenor-consulting/muster/blob/main/README.md#add-a-main-machine-from-muster-hosted" target="_blank" rel="noreferrer">Firewall instructions</a>
              </div>}
              {phase === 'done' && <p className="mt-0.5 text-xs text-muted-foreground">{machine.name} was added to {poolName}.</p>}
              {showingCommand && <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <Button size="sm" onClick={simulate} disabled={!canPlay}><Play aria-hidden="true" />{phase === 'firewall' ? 'Retry sample setup' : 'Preview setup'}</Button>
                {phase === 'waiting' && <DropdownMenu>
                  <DropdownMenuTrigger asChild><Button size="sm" variant="ghost" disabled={!canPlay}>More examples <ChevronDown aria-hidden="true" /></Button></DropdownMenuTrigger>
                  <DropdownMenuContent align="start"><DropdownMenuItem onSelect={() => onState({ ...state, phase: 'firewall' })}>Show a firewall check that stops</DropdownMenuItem></DropdownMenuContent>
                </DropdownMenu>}
              </div>}
              {phase === 'done' && mode === 'additional' && <SheetClose asChild><Button size="sm" className="mt-3" asChild><Link to="/machines">View machines <ArrowRight aria-hidden="true" /></Link></Button></SheetClose>}
            </div>
          </div>
        </div>
        {(phase === 'playing' || phase === 'done') && <ol className="divide-y overflow-hidden rounded-xl border bg-card" aria-label="Setup steps">
          {steps.map((text, index) => {
            const done = phase === 'done' || index < step;
            const current = phase === 'playing' && index === step;
            return <li key={text} aria-current={current ? 'step' : undefined} className={cn('flex min-h-11 items-center gap-2.5 px-3.5 py-2 text-sm', current && 'bg-accent', !current && !done && 'text-muted-foreground')}>
              <span aria-hidden="true" className={cn('grid size-5 shrink-0 place-items-center rounded-full text-[11px] font-medium', done ? 'bg-accent text-good' : 'bg-secondary text-muted-foreground')}>
                {done ? <Check className="size-3.5" /> : index + 1}
              </span>
              <span className="min-w-0 flex-1">{text}</span>
              <span className="shrink-0 text-[11px] text-muted-foreground">{done ? 'Done' : current ? 'In progress' : 'Waiting'}</span>
            </li>;
          })}
        </ol>}
        <span className="sr-only" role="status">{phase === 'playing' ? 'In progress: ' + steps[step] : phase === 'done' ? 'Sample setup complete.' : ''}</span>
      </section>
    </div>
  );
}
