import { useState } from 'react';
import { ArrowDownRight, ArrowRight, Bell, Github, Pencil, Server, Workflow } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader, PoolStrip } from '@/components/common';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import type { Pool } from '@/demo';

export function Settings({ pool, onRename, onAppReport }: { pool: Pool; onRename: (name: string) => void; onAppReport: (present: boolean) => void }) {
  const [name, setName] = useState(pool.name);
  const [saved, setSaved] = useState(false);
  const identity = pool.stale ? null : pool.app;
  return <>
    <PageHeader title="Settings" summary="Change what you see for this pool and explore other sample accounts." />
    <PoolStrip pool={pool} />
    <div className="grid min-w-0 items-start gap-4 xl:grid-cols-2">
      <Card className="min-w-0 gap-4 rounded-xl p-4 shadow-xs sm:p-5">
        <div className="flex items-start gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-good"><Pencil aria-hidden="true" className="size-[18px]" /></span><div><h2 className="font-semibold">Pool name</h2><p className="mt-1 text-sm text-muted-foreground">Only this account sees the name. It doesn’t rename {pool.main} or send a change to the pool.</p></div></div>
        <form className="grid gap-2 border-t pt-4" onSubmit={(event) => { event.preventDefault(); const trimmed = name.trim(); if (!trimmed) return; onRename(trimmed); setName(trimmed); setSaved(true); }}>
          <label htmlFor="pool-name" className="text-sm font-medium">Display name</label>
          <div className="flex flex-wrap items-center gap-2"><Input id="pool-name" value={name} onChange={(event) => { setName(event.target.value); setSaved(false); }} maxLength={40} className="min-w-0 basis-44 flex-1 text-base sm:text-sm" /><Button size="sm" disabled={!name.trim() || name.trim() === pool.name}>Save pool name</Button></div>
          {saved && <p role="status" className="text-xs text-good">Sample pool name saved.</p>}
        </form>
      </Card>
      <Card className="gap-4 rounded-xl p-4 shadow-xs sm:p-5">
        <div className="flex items-start gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-good"><Github aria-hidden="true" className="size-5" /></span><div><h2 className="font-semibold">GitHub App</h2><p className="mt-1 text-sm text-muted-foreground">What the latest report proves about this pool’s App.</p></div></div>
        <div className="space-y-3 border-t pt-4">
          {identity ? <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="text-sm font-semibold">{identity.name}</p><p className="mt-0.5 text-xs text-muted-foreground">{identity.organization}</p></div><Badge variant="outline" className="bg-accent text-good">Installation verified</Badge></div>
            : <p className="text-sm text-muted-foreground">The main machine hasn’t provided current proof of an installation. An App may still be installed.</p>}
          {pool.managed && !pool.stale && <div className="flex flex-wrap gap-2">
            {identity ? <Link className={buttonVariants({ variant: 'outline', size: 'sm' })} to="/organizations">Manage organizations <ArrowRight aria-hidden="true" /></Link> : <Link className={buttonVariants({ variant: 'outline', size: 'sm' })} to="/first-visit">Preview App setup <ArrowRight aria-hidden="true" /></Link>}
            <Button size="sm" variant="ghost" onClick={() => onAppReport(!identity)}>{identity ? 'Preview a report without proof' : 'Preview a verified report'}</Button>
          </div>}
        </div>
      </Card>
      <Card className="gap-4 rounded-xl p-4 shadow-xs sm:p-5">
        <div className="flex items-start gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-good"><Workflow aria-hidden="true" className="size-5" /></span><div><h2 className="font-semibold">First visit</h2><p className="mt-1 text-sm text-muted-foreground">Set up a first machine in a separate sample account and see what happens before the first job.</p></div></div>
        <div className="flex flex-wrap gap-2 border-t pt-4">
          <Link className={buttonVariants({ size: 'sm' })} to="/first-visit">Preview first visit <ArrowRight aria-hidden="true" /></Link>
          <Link className={buttonVariants({ variant: 'ghost', size: 'sm' })} to="/first-visit/sign-in">Preview sign-in <ArrowDownRight aria-hidden="true" /></Link>
        </div>
      </Card>
      <Card className="gap-4 rounded-xl p-4 shadow-xs sm:p-5">
        <div className="flex items-start gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-good"><Bell aria-hidden="true" className="size-5" /></span><div><h2 className="font-semibold">Messages</h2><p className="mt-1 text-sm text-muted-foreground">See how confirming an email address works, without sending anything.</p></div></div>
        <div className="border-t pt-4"><Link className={buttonVariants({ variant: 'outline', size: 'sm' })} to="/messages">Manage messages <ArrowRight aria-hidden="true" /></Link></div>
      </Card>
      {pool.managed && <Card className="gap-4 rounded-xl p-4 shadow-xs sm:p-5">
        <div className="flex items-start gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-good"><Server aria-hidden="true" className="size-5" /></span><div><h2 className="font-semibold">Remove this pool</h2><p className="mt-1 text-sm text-muted-foreground">Remove the other machines first, then the main machine.</p></div></div>
        <div className="border-t pt-4"><Link className={buttonVariants({ variant: 'outline', size: 'sm' })} to="/removal">View removal steps <ArrowRight aria-hidden="true" /></Link></div>
        <details className="border-t pt-3 text-sm"><summary className="cursor-pointer font-medium">What if the Hosted account is removed?</summary><p className="mt-2 text-xs text-muted-foreground">Hosted deactivates the account and removes its pools’ private network settings. Existing access can last until the machines next check in. Muster stays on the machines and the GitHub Apps stay in GitHub.</p></details>
      </Card>}
    </div>
  </>;
}
