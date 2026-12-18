import { useState } from 'react';
import { Activity, ArrowRight, Check, Clock3, CircleHelp, Server } from 'lucide-react';
import { MemoryBar, PageHeader } from '@/components/common';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { liveRoom, pictureFor, recentByProject, runningJobs, unnamedWaits, type Picture } from '@/board';
import { duration, type Memory, type Pool } from '@/demo';
import { BoardCard, PictureMenu, PictureStatus } from './jobs';

function Resource({ name, unit, value }: { name: string; unit: string; value: Memory }) {
  return <div className="space-y-1.5">
    <div className="flex flex-wrap justify-between gap-1 text-[11px] text-muted-foreground"><span className="font-medium text-foreground">{name}</span><span>{value.inUse} in use · {value.held - value.inUse} held · {value.total - value.held} free {unit}</span></div>
    <MemoryBar memory={value} />
  </div>;
}


export function Live({ pool }: { pool: Pool }) {
  const [selected, setSelected] = useState<Picture>('current');
  const picture = pictureFor(pool, selected);
  return <>
    <PageHeader title="Live view" summary="See what the pool reported waiting, on machines and finished, in one picture." action={<PictureMenu onPicture={setSelected} />} />
    <PictureStatus pool={pool} picture={picture} />
    {picture === 'unavailable' ? <BoardCard title="No current picture"><p className="p-4 text-sm text-muted-foreground">The main machine did not report this view. No jobs or machine activity are drawn.</p></BoardCard> : <>
      <Card className="min-w-0 gap-4 rounded-xl p-4 shadow-xs sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="flex items-center gap-2 font-semibold"><Activity aria-hidden="true" className="size-[18px] text-good" />Pool flow</h2><Badge variant="outline" className={picture === 'stale' ? 'bg-attention-surface text-attention' : 'bg-accent text-good'}>{picture === 'stale' ? 'Paused · last picture at 09:42' : 'Sample picture · moving markers'}</Badge></div>
        <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,0.82fr)_minmax(0,1.4fr)_minmax(0,0.88fr)]">
          <section aria-label="Waiting" className="min-w-0 space-y-3 rounded-lg bg-muted/50 p-3">
            <h3 className="flex items-center gap-2 text-sm font-semibold"><Clock3 aria-hidden="true" className="size-4 text-muted-foreground" />Waiting</h3>
            <ul className="space-y-2">{unnamedWaits.map((job) => <li key={job.id} className="rounded-lg border bg-card p-3 text-xs"><span className="flex items-start gap-1.5 font-medium"><CircleHelp aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />A job we cannot name yet</span><span className="mt-1 block text-muted-foreground">{job.size} · {duration(job.wait)}</span></li>)}</ul>
          </section>
          <section aria-label="Machines" className="min-w-0 space-y-3 rounded-lg bg-muted/50 p-3">
            <h3 className="flex items-center gap-2 text-sm font-semibold"><Server aria-hidden="true" className="size-4 text-muted-foreground" />Machines</h3>
            <div className="space-y-2">{pool.machines.map((machine) => {
              const resources = !machine.drained && liveRoom.find((sample) => sample.machine === machine.id);
              const jobs = machine.drained ? [] : runningJobs.filter((job) => job.machine === machine.id);
              return <article key={machine.id} className="space-y-2.5 rounded-lg border bg-card p-3">
                <h4 className="text-sm font-semibold">{machine.name}</h4>
                {resources ? <><Resource name="Memory" unit="GB" value={resources.memory} /><Resource name="Processors" unit="cores" value={resources.processor} /></> : <p className="text-xs text-muted-foreground">Machine activity not reported.</p>}
                {jobs.map((job) => <div key={job.id} className="flex min-w-0 items-center gap-2 overflow-hidden rounded-md bg-accent px-2.5 py-1.5 text-xs text-accent-foreground"><span className="w-7 shrink-0" aria-hidden="true"><ArrowRight className={'size-3.5 ' + (picture === 'current' ? 'motion-safe:animate-[reported-move_2.8s_ease-in-out_infinite]' : '')} /></span><span className="font-medium">{job.name}</span></div>)}
              </article>;
            })}</div>
          </section>
          <section aria-label="Finished by project" className="min-w-0 space-y-3 rounded-lg bg-muted/50 p-3">
            <h3 className="flex items-center gap-2 text-sm font-semibold"><Check aria-hidden="true" className="size-4 text-good" />Finished by project</h3>
            {Object.entries(recentByProject).map(([project, jobs]) => <div key={project} className="rounded-lg border bg-card p-3"><h4 className="text-xs font-semibold wrap-anywhere">{project}</h4><ul className="mt-1.5 space-y-1 text-xs text-muted-foreground">{jobs.map((job) => <li key={job.id}>{job.name} · {job.result}</li>)}</ul></div>)}
          </section>
        </div>
        <p className="text-xs text-muted-foreground">The waiting rows aren’t matched to jobs on machines. Motion marks reported running jobs; it doesn’t predict where a job will go.</p>
      </Card>
    </>}
  </>;
}
