import { ArrowLeft, ArrowRight, Check, CircleAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader, PoolStrip } from '@/components/common';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { runningJobs } from '@/board';
import { sampleUpdate, type Pool, type Removal as RemovalRecord } from '@/demo';

const readme = 'https://github.com/swenor-consulting/muster/blob/main/README.md';
const offboarding = readme + '#add-a-main-machine-from-muster-hosted';
type Kind = 'main' | 'reachable' | 'unreachable';

function LocalCleanup() {
  return <>run <code>sudo /var/lib/muster-machine-add/muster leave --local-cleanup</code> on the worker. Coordinated leave is not available for Hosted-added workers. If local cleanup reports remaining runtime processes, reboot with the old agent disabled and retry local cleanup.</>;
}

function ReadmeSteps({ kind }: { kind: Kind }) {
  return <Card className="min-w-0 gap-4 rounded-xl p-4 shadow-xs sm:p-5">
    <div><h2 className="font-semibold">README’s steps</h2><p className="mt-1 text-xs text-muted-foreground">The site can’t verify steps you run on a machine. Don’t run these from the prototype.</p></div>
    <div data-readme className="space-y-3 border-t pt-4 text-sm">
      {kind === 'main' ? <p><strong>Main machine:</strong> save any changes to the generated pool file, then run <code>uninstall</code> with sudo from the verified build currently serving the pool. Run <code>sudo /var/lib/muster-machine-add/muster uninstall</code> only if you have not upgraded since setup. Uninstall the main machine before removing it in <strong>Your machines</strong> or rebooting it during offboarding.</p>
        : kind === 'unreachable' ? <>
          <div className="rounded-lg border bg-muted/50 p-3"><h3 className="mb-1 text-xs font-semibold">Local cleanup excerpt</h3><p><LocalCleanup /></p></div>
          <p><strong>Unreachable worker or incomplete setup:</strong> use <strong>Remove machine</strong> in <strong>Your machines</strong>. If the machine becomes reachable before removal, drain it first if it has joined the pool. If a lost worker's runner Pods are stuck terminating, verify the host is powered off and follow the <a href={readme + '#remove-an-unreachable-worker'} target="_blank" rel="noreferrer" className="text-good underline underline-offset-2">non-graceful shutdown steps</a> before retrying <strong>Remove machine</strong>. Before reusing a forgotten worker, stop and disable its old agent and run the local cleanup above.</p>
        </>
        : <>
          <p><strong>Reachable Hosted worker:</strong> on the main machine, run <code>withdraw --node NODE</code> with sudo from the verified build currently serving the pool. If the main machine has not been upgraded since setup, run <code>sudo /var/lib/muster-machine-add/muster withdraw --node NODE</code>. Use the exact Kubernetes Node name. Keep the worker agent running while its jobs finish. On the main machine, wait until this shows no unfinished runner pods:</p>
          <pre className="overflow-auto rounded-lg bg-muted p-3 text-xs" tabIndex={0}><code>{'sudo k3s kubectl get pods -A -l app.kubernetes.io/component=runner \\\n  --field-selector spec.nodeName=NODE,status.phase!=Succeeded,status.phase!=Failed'}</code></pre>
          <p>Stop and disable the worker agent with <code>sudo systemctl disable --now k3s-agent.service</code>. Use <strong>Remove machine</strong> in <strong>Your machines</strong>, then <LocalCleanup /></p>
        </>}
      <p className="border-t pt-3">If removal is pending, bring every other machine in that pool online and retry. If another machine is permanently lost, remove it too, then retry the original removal once the lost machine's Node is gone. An unverified offline machine still in the pool cannot count as confirmation.</p>
    </div>
    <a className={buttonVariants({ variant: 'outline', size: 'sm' }) + ' self-start'} href={offboarding} target="_blank" rel="noreferrer">Read the full README procedure <ArrowRight aria-hidden="true" /></a>
  </Card>;
}

export function Removal({ pool, machineId, onRequest, onCleared, onFinish, onCancel }: { pool: Pool; machineId: string | null; onRequest: (record: RemovalRecord) => void; onCleared: (id: string) => void; onFinish: (id: string) => void; onCancel: (id: string) => void }) {
  const machine = pool.machines.find((candidate) => candidate.id === machineId);
  const offlineSurvivor = pool.machines.find((candidate) => candidate.id !== machineId && candidate.state === 'Offline');
  const main = machine?.id === pool.main;
  const known = machine && pool.id === 'oak' && !pool.stale && machine.state !== 'Offline';
  const jobs = known && !machine.drained ? runningJobs.filter((job) => job.machine === machine.id) : [];
  const kind = main ? 'main' : machine?.state === 'Offline' ? 'unreachable' : 'reachable';
  const current = pool.removals.find((request) => request.machineId === machineId);
  return <>
    <PageHeader title="Removal" summary={machine ? 'Preview removing ' + machine.name + ' from ' + pool.name + '.' : 'Remove the other machines first, then the main machine.'} action={<Link className={buttonVariants({ variant: 'outline' })} to="/machines"><ArrowLeft aria-hidden="true" />Your machines</Link>} />
    <PoolStrip pool={pool} />
    {machine ? <div className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      <Card className="min-w-0 gap-4 rounded-xl p-4 shadow-xs sm:p-5">
        <div><h2 className="font-semibold">{machine.name}</h2><p className="mt-1 text-sm text-muted-foreground">{main ? 'Main machine. Removing it from the site and uninstalling on the machine are separate.' : 'Removal from the site doesn’t do the README steps on the machine.'}</p></div>
        <div className="space-y-2 rounded-lg border border-attention-border bg-attention-surface p-3 text-sm text-attention"><p className="flex items-start gap-2 font-medium"><CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />{known ? 'Removing now puts jobs on this machine at risk.' : 'No current job list. Any job on this machine is at risk if you remove it now.'}</p>
          {jobs.length > 0 && <ul className="list-disc pl-6">{jobs.map((job) => <li key={job.id}>{job.name}</li>)}</ul>}
          {known && <p className="text-xs">Jobs can be missing from this list and are at risk too.</p>}
        </div>
        {current ? <div className="space-y-3 border-t pt-4">
          <Badge variant="outline" className="bg-attention-surface text-attention">Removal not finished</Badge>
          <p className="text-sm text-muted-foreground">{current.choice === 'after-job' && !current.needsSiteFinish ? 'The main machine waits for starting and running jobs to finish. Its check when it acts decides, not this page’s last report.' : 'Waiting for the site to finish this removal. This does not confirm work on the machine.'}</p>
          <div className="flex flex-wrap gap-2">
            {current.choice === 'after-job' && !current.needsSiteFinish ? <><Button size="sm" onClick={() => onCleared(machine.id)}>{machine.state !== 'Paused' ? 'Preview pause report' : machine.drained ? 'Preview main machine check' : 'Preview jobs finishing'}</Button><Button size="sm" variant="outline" onClick={() => onCancel(machine.id)}>Preview resume and cancel</Button></>
              : offlineSurvivor ? <div className="space-y-2"><p className="text-sm text-attention">{offlineSurvivor.name} is offline. Bring it online or remove it if it’s permanently lost, then retry.</p><Link className={buttonVariants({ variant: 'outline', size: 'sm' })} to={'/removal?machine=' + offlineSurvivor.id}>Review {offlineSurvivor.name}</Link></div>
                : <Button size="sm" onClick={() => onFinish(machine.id)}>Preview completed site removal</Button>}
          </div>
        </div> : !pool.managed ? <p className="text-sm text-muted-foreground">This pool was set up by hand. This page sends it no change.</p>
            : main && pool.machines.length > 1 ? <p className="text-sm text-muted-foreground">Remove all other machines before removing the main machine.</p>
              : <div className="flex flex-wrap gap-2 border-t pt-4">
                {!main && machine.state !== 'Offline' && !pool.stale && machine.version === sampleUpdate.newer && <Button size="sm" onClick={() => onRequest({ machineId: machine.id, name: machine.name, choice: 'after-job' })}>Let it finish, then remove</Button>}
                <Button size="sm" variant="outline" onClick={() => onRequest({ machineId: machine.id, name: machine.name, choice: 'now' })}>Remove now</Button>
              </div>}
      </Card>
      {pool.managed && <ReadmeSteps kind={kind} />}
    </div> : <Card className="gap-0 divide-y rounded-xl py-0 shadow-xs">
      <h2 className="p-4 font-semibold">Your machines</h2>
      {pool.removed.map(({ id, name }) => <div key={id} className="px-4 py-3 text-sm"><p className="flex items-center gap-2"><Check aria-hidden="true" className="size-4 text-good" />{name} · site removal finished</p>{id !== pool.main && <p className="mt-1 pl-6 text-xs text-muted-foreground">Existing private network access can last until the machines next check in.</p>}</div>)}
      {[...pool.machines].sort((a, b) => Number(a.id === pool.main) - Number(b.id === pool.main)).map((item) => <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"><span>{item.name}{item.id === pool.main && ' · Main machine'}</span><Link className={buttonVariants({ variant: 'outline', size: 'sm' })} to={'/removal?machine=' + item.id}>{pool.removals.some((request) => request.machineId === item.id) ? 'Finish removing ' + item.name : 'View removal steps'}</Link></div>)}
    </Card>}
  </>;
}
