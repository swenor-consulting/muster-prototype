import { ArrowRight, Bell, CircleCheck, Mail, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader, PoolStrip } from '@/components/common';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import type { Pool } from '@/demo';
import { problemKey, type Problem } from '@/report';
import { problemDetails } from './problems';

export type Message = { poolId: string; problem: Problem; kind: 'started' | 'ended' };
export type Mailbox = { address: 'none' | 'pending' | 'confirmed'; usedToday: boolean; messages: Message[] };
export const emptyMailbox: Mailbox = { address: 'none', usedToday: false, messages: [] };
const address = 'mira@example.invalid';

export function Messages({ pool, pools, box, onChange }: { pool: Pool; pools: Pool[]; box: Mailbox; onChange: (mailbox: Mailbox) => void }) {
  return <>
    <PageHeader title="Messages" summary="Tell me when something needs me." />
    <PoolStrip pool={pool} />
    <div className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <Card className="gap-4 rounded-xl p-4 shadow-xs sm:p-5">
        <div className="flex items-start gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-good"><Bell aria-hidden="true" className="size-[18px]" /></span><div><h2 className="font-semibold">Problem emails</h2><p className="mt-1 text-sm text-muted-foreground">After you confirm your address, Muster emails once when a problem starts and once when it ends. No other updates.</p></div></div>
        <div className="space-y-3 border-t pt-4">
          {box.address !== 'none' && <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm"><span>{address}</span><Badge variant="outline" className={box.address === 'confirmed' ? 'bg-accent text-good' : 'bg-attention-surface text-attention'}>{box.address === 'confirmed' ? 'Confirmed' : 'Needs confirmation'}</Badge></div>}
          {box.address === 'none' ? <>
            <p className="text-sm text-muted-foreground">Use a sample address. This preview doesn’t send email or collect real addresses.</p>
            {box.usedToday ? <p className="text-sm font-medium">A confirmation was already sent today. Wait until tomorrow to try again.</p> : <Button size="sm" onClick={() => onChange({ ...box, address: 'pending', usedToday: true })}><Mail aria-hidden="true" />Send sample confirmation</Button>}
          </> : <Button size="sm" variant="outline" onClick={() => onChange({ ...box, address: 'none', messages: [] })}><Trash2 aria-hidden="true" />Remove sample address</Button>}
        </div>
      </Card>
      <section className="space-y-3" aria-label="Sample inbox">
        <h2 className="font-semibold">Sample inbox</h2>
        {box.address === 'pending' && <Card className="gap-3 rounded-xl p-4 shadow-xs sm:p-5">
          <div className="flex items-start gap-2"><Mail aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" /><div><h3 className="text-sm font-semibold">Confirm your email address</h3><p className="mt-0.5 text-xs text-muted-foreground">To {address}</p></div></div>
          <Button className="self-start" size="sm" variant="outline" onClick={() => onChange({ ...box, address: 'confirmed' })}><CircleCheck aria-hidden="true" />Confirm sample address</Button>
        </Card>}
        {box.messages.length === 0 && <p className="text-sm text-muted-foreground">No problem emails.</p>}
        {box.messages.map(({ poolId, problem, kind }) => {
          const detail = problemDetails(problem);
          const name = pools.find((candidate) => candidate.id === poolId)?.name;
          return <Card key={poolId + ':' + problemKey(problem) + ':' + problem.first + ':' + kind} className="gap-3 rounded-xl p-4 shadow-xs sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="min-w-0 text-sm font-semibold wrap-anywhere">{name} · {detail.title}</h3><Badge variant="outline">{kind === 'started' ? 'Started ' + problem.first : 'Ended ' + problem.ended}</Badge></div>
            <p className="text-sm text-muted-foreground">{kind === 'started' ? detail.happened : 'This problem has ended.'}</p>
            {kind === 'started' && <p className="text-sm text-muted-foreground">{detail.unaffected} {detail.action}</p>}
            <Link to={'/problems?pool=' + poolId} className={buttonVariants({ variant: 'outline', size: 'sm' }) + ' self-start'}>View Problems <ArrowRight aria-hidden="true" /></Link>
          </Card>;
        })}
      </section>
    </div>
  </>;
}
