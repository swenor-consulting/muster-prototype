import { ArrowLeft, ArrowRight, Check, Clock3, Github, LockKeyhole, Server } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader, PoolStrip } from '@/components/common';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import type { Pool } from '@/demo';
import { Permissions } from './first-visit';

export type OrganizationPhase = 'idle' | 'github' | 'approval' | 'returned' | 'local' | 'confirmed' | 'reported' | 'removed';
const organization = 'maple-studio';
const app = 'Maple Studio Builds';
const installation = 'Sample installation 02';

export function Organizations({ pool, phase, onChange }: { pool: Pool; phase: OrganizationPhase; onChange: (phase: OrganizationPhase) => void }) {
  const available = !!pool.app && pool.managed && !pool.stale;
  const added = available && phase === 'reported';
  const started = phase !== 'idle' && phase !== 'removed';
  return <>
    <PageHeader title="Organizations" summary="Review this pool’s GitHub organizations. Another organization needs your yes on the main machine." action={<Link className={buttonVariants({ variant: 'outline' })} to="/settings"><ArrowLeft aria-hidden="true" />Settings</Link>} />
    <PoolStrip pool={pool} />
    <div className="grid min-w-0 items-start gap-4 xl:grid-cols-2">
      <Card className="min-w-0 gap-0 rounded-xl py-0 shadow-xs">
        <h2 className="border-b p-4 font-semibold">Reported installations</h2>
        {pool.app && !pool.stale ? <div className="flex flex-wrap items-center justify-between gap-2 p-4"><div><p className="text-sm font-semibold">{pool.app.organization}</p><p className="text-xs text-muted-foreground">{pool.app.name}</p></div><Badge variant="outline" className="bg-accent text-good"><Check aria-hidden="true" />Installation verified</Badge></div> : <p className="p-4 text-sm text-muted-foreground">No current report showing an installation.</p>}
        {added && <div className="flex flex-wrap items-center justify-between gap-2 border-t p-4"><div><p className="text-sm font-semibold">{organization}</p><p className="text-xs text-muted-foreground">{app}</p></div><Badge variant="outline" className="bg-accent text-good"><Check aria-hidden="true" />Confirmed on {pool.main}</Badge></div>}
        {available && phase === 'removed' && <p role="status" className="border-t p-4 text-sm text-muted-foreground">The main machine reported {organization} removed. Jobs for {pool.app?.organization} can keep running.</p>}
      </Card>
      <Card className="min-w-0 gap-4 rounded-xl p-4 shadow-xs sm:p-5">
        <h2 className="flex items-center gap-2 font-semibold"><Github aria-hidden="true" className="size-5 text-good" />Another organization</h2>
        {!available ? <p className="text-sm text-muted-foreground">This example needs a site-managed pool and a current report of its first App.</p> : <div className="space-y-3 border-t pt-4">
          {started && <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><Clock3 aria-hidden="true" className="size-4" />Sample request started · 09:42</div>}
          {(phase === 'idle' || phase === 'removed') && <>
            <p className="text-sm text-muted-foreground">Jobs for another organization can run on the same machines. You must own both organizations and every machine in the pool. Muster does not verify ownership.</p>
            <div className="flex flex-wrap gap-2"><Button size="sm" onClick={() => onChange('github')}>Open sample GitHub setup <ArrowRight aria-hidden="true" /></Button><Permissions /></div>
          </>}
          {phase === 'github' && <>
            <p className="text-sm text-muted-foreground">Sample GitHub setup for {organization}. Nothing is sent to GitHub.</p>
            <div className="flex flex-wrap gap-2"><Button size="sm" onClick={() => onChange('returned')}>Return from sample GitHub</Button><Button size="sm" variant="outline" onClick={() => onChange('approval')}>Preview owner approval pending</Button></div>
          </>}
          {(phase === 'approval' || phase === 'returned') && <>
            <p role="status" className="rounded-lg border border-attention-border bg-attention-surface p-3 text-sm text-attention">The main machine hasn’t reported the App. GitHub may be waiting for an organization owner.</p>
            <Button size="sm" onClick={() => onChange('local')}>Preview the check on {pool.main}</Button>
          </>}
          {phase === 'local' && <>
            <p className="flex items-center gap-2 text-sm font-semibold"><Server aria-hidden="true" className="size-4 text-good" />On the main machine · {pool.main}</p>
            <p className="text-xs text-muted-foreground">This sample shows what the main machine checked with GitHub. It is not a command.</p>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-lg border bg-muted/50 p-3 text-sm"><dt>Organization</dt><dd className="break-words font-medium">{organization}</dd><dt>App</dt><dd className="break-words font-medium">{app}</dd><dt>Installation</dt><dd className="break-words font-medium">{installation}</dd></dl>
            <p className="flex items-start gap-2 text-xs text-muted-foreground"><LockKeyhole aria-hidden="true" className="size-4 shrink-0" />A yes there is only for these three values. No jobs for this organization start before then. The private key stays on the main machine.</p>
            <Button size="sm" onClick={() => onChange('confirmed')}>Preview saying yes on {pool.main}</Button>
          </>}
          {phase === 'confirmed' && <><p role="status" className="text-sm text-muted-foreground">The sample confirmation happened on {pool.main}. This page is waiting for its report.</p><Button size="sm" onClick={() => onChange('reported')}>Preview confirmed installation report</Button></>}
          {added && <><p className="text-sm text-muted-foreground">The pool reports both organizations. The second App does not replace the first.</p><Button variant="outline" size="sm" onClick={() => onChange('removed')}>Preview report after removing {organization}</Button></>}
        </div>}
      </Card>
    </div>
  </>;
}
