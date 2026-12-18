import { useState } from 'react';
import { Check, Copy, Pencil, Timer } from 'lucide-react';
import { PageHeader, PoolStrip } from '@/components/common';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { sampleUpdate, type Machine, type Pool } from '@/demo';

export type Size = { name: string; processors: number; upTo: number; memory: number; disk: number; tools: string; editable: boolean };
export const sampleSizes: Size[] = [
  { name: '2c-4g', processors: 2, upTo: 4, memory: 4, disk: 30, tools: 'Standard', editable: true },
  { name: '4c-16g', processors: 4, upTo: 6, memory: 16, disk: 40, tools: 'Browser testing', editable: true },
  { name: '4c-16g-docker', processors: 4, upTo: 4, memory: 16, disk: 40, tools: 'Docker in its own virtual machine', editable: false },
];
export type SizeChange = { kind: 'change'; name: string; processors: number; memory: number } | { kind: 'remove'; name: string } | { kind: 'target'; minutes: number };

export function sampleSlots(machine: Machine, name: string, processors: number, memory: number) {
  const prior = machine.fits.find((fit) => fit.size === name)?.jobs;
  if (prior === undefined || prior === null || !machine.memory) return null;
  return Math.min(Math.floor(machine.processors / processors), Math.floor(machine.memory.total / memory));
}

function WorkflowCopy({ name }: { name: string }) {
  const [copied, setCopied] = useState(false);
  return <div className="flex min-w-0 flex-wrap items-center gap-1.5"><code className="break-all rounded bg-muted px-1.5 py-0.5 text-xs">runs-on: {name}</code><Button aria-label={'Copy runs-on for ' + name} title={'Copy runs-on for ' + name} variant="ghost" size="icon" className="size-7" onClick={async () => { try { await navigator.clipboard.writeText('runs-on: ' + name); setCopied(true); } catch { setCopied(false); } }}>{copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}</Button><span aria-live="polite" className="sr-only">{copied && 'Copied'}</span></div>;
}

function EditSize({ pool, size, onRequest }: { pool: Pool; size: Size; onRequest: (change: SizeChange) => void }) {
  const [processors, setProcessors] = useState(String(size.processors));
  const [memory, setMemory] = useState(String(size.memory));
  const cores = Number(processors), gb = Number(memory);
  const valid = Number.isSafeInteger(cores) && cores > 0 && cores <= size.upTo && Number.isSafeInteger(gb) && gb > 0;
  const eligible = valid ? pool.machines.filter((machine) => (sampleSlots(machine, size.name, cores, gb) ?? 0) > 0) : [];
  return <form className="space-y-4 overflow-auto p-5 sm:p-6" onSubmit={(event) => { event.preventDefault(); if (eligible.length) onRequest({ kind: 'change', name: size.name, processors: cores, memory: gb }); }}>
    <div className="grid grid-cols-2 gap-3"><label className="min-w-0 space-y-1.5 text-sm font-medium">Processors<Input type="number" min="1" max={size.upTo} step="1" value={processors} onChange={(event) => setProcessors(event.target.value)} required /></label><label className="min-w-0 space-y-1.5 text-sm font-medium">Memory (GB)<Input type="number" min="1" step="1" value={memory} onChange={(event) => setMemory(event.target.value)} required /></label></div>
    <p className="rounded-lg border bg-muted/50 p-3 text-sm text-muted-foreground" role="status">{eligible.length ? 'Fits on ' + eligible.map((machine) => machine.name).join(', ') + ' when idle.' : valid ? 'No confirmed machine fits this size.' : 'Use 1–' + size.upTo + ' processors and a whole number above zero for memory.'}</p>
    <p className="text-xs text-muted-foreground">Name and tools stay the same. The change waits for the main machine’s report.</p>
    <Button size="sm" disabled={!eligible.length || (cores === size.processors && gb === size.memory)}>Request change</Button>
  </form>;
}

export function JobSizes({ pool, sizes, pending, onRequest, onReport }: { pool: Pool; sizes: Size[]; pending: SizeChange | null; onRequest: (change: SizeChange) => void; onReport: () => void }) {
  const main = pool.machines.find((machine) => machine.id === pool.main);
  const canEdit = pool.managed && !pool.stale && main?.version === sampleUpdate.newer;
  const [editing, setEditing] = useState<{ size: Size; action: 'change' | 'remove' } | null>(null);
  const [target, setTarget] = useState(String(pool.waitTarget / 60));
  const targetNumber = Number(target);
  const targetValid = Number.isInteger(targetNumber) && targetNumber >= 1 && targetNumber <= 60;
  const request = (change: SizeChange) => { setEditing(null); onRequest(change); };
  return <>
    <PageHeader title="Job sizes" summary="See what each job gets and what to put in its workflow." />
    <PoolStrip pool={pool} />
    {pending && <Card className="flex-row flex-wrap items-center justify-between gap-3 border-attention-border bg-attention-surface p-3.5 text-attention"><p role="status" className="text-sm font-medium">{pending.kind === 'target' ? 'Wait target' : pending.name} · waiting for the main machine’s report</p>{canEdit && <Button size="sm" onClick={onReport}>Preview size report</Button>}</Card>}
    <Card className="min-w-0 gap-0 overflow-hidden rounded-xl py-0 shadow-xs">
      <div className="border-b px-4 py-3.5"><h2 className="font-semibold">Available job sizes</h2><p className="mt-0.5 text-xs text-muted-foreground">{!pool.managed ? 'This pool was set up by hand. Make changes on the main machine.' : !canEdit ? 'No current report showing changes are available. This sample needs ' + sampleUpdate.newer + ' on the main machine.' : 'Add sizes on the main machine. The site can change only sizes it manages.'}</p></div>
      {sizes.length ? <Table aria-label="Available job sizes"><TableHeader><TableRow className="bg-muted/40 text-xs"><TableHead scope="col" className="pl-4">Name and workflow</TableHead><TableHead scope="col">What a job gets</TableHead><TableHead scope="col" className="pr-4 text-right">Changes</TableHead></TableRow></TableHeader><TableBody>
        {sizes.map((size) => <TableRow key={size.name}>
          <TableCell className="min-w-28 space-y-1 whitespace-normal pl-4"><div className="font-semibold">{size.name}</div><WorkflowCopy name={size.name} /></TableCell>
          <TableCell className="min-w-28 whitespace-normal"><div className="text-xs tabular-nums">{size.processors} processors and {size.memory} GB memory set aside</div><div className="mt-1 text-xs text-muted-foreground">Up to {size.upTo} processors · {size.memory} GB memory limit · {size.disk} GB disk</div><div className="mt-1 text-xs text-muted-foreground">{size.tools}</div></TableCell>
          <TableCell className="pr-4 text-right">{canEdit && size.editable ? <div className="flex flex-wrap justify-end gap-1"><Button variant="ghost" size="sm" disabled={!!pending} onClick={() => setEditing({ size, action: 'change' })} aria-label={'Change ' + size.name}><Pencil aria-hidden="true" />Change</Button>{sizes.length > 1 && <Button variant="ghost" size="sm" disabled={!!pending} onClick={() => setEditing({ size, action: 'remove' })} aria-label={'Remove ' + size.name}>Remove</Button>}</div> : <Badge variant="outline">Read only</Badge>}</TableCell>
        </TableRow>)}
      </TableBody></Table> : <p className="p-4 text-sm text-muted-foreground">No job sizes reported for this picture.</p>}
    </Card>
    <Card className="max-w-[40rem] gap-3 rounded-xl p-4 shadow-xs">
      <h2 className="flex items-center gap-2 font-semibold"><Timer aria-hidden="true" className="size-4 text-good" />Wait target</h2>
      {!pool.stale && sizes.length > 0 && <p className="text-sm">{pool.waitTarget / 60} {pool.waitTarget === 60 ? 'minute' : 'minutes'} · reported by the main machine</p>}
      {canEdit && <form className="flex flex-wrap items-end gap-2 border-t pt-3" onSubmit={(event) => { event.preventDefault(); if (targetValid) request({ kind: 'target', minutes: targetNumber }); }}><label className="space-y-1 text-sm font-medium">New target (minutes)<Input className="w-36" type="number" min="1" max="60" step="1" value={target} onChange={(event) => setTarget(event.target.value)} required /></label><Button size="sm" disabled={!!pending || !targetValid || targetNumber * 60 === pool.waitTarget}>Request new target</Button></form>}
    </Card>
    <Sheet open={!!editing} onOpenChange={(open) => { if (!open) setEditing(null); }}><SheetContent className="w-full max-w-[100vw] gap-0 sm:max-w-[30rem]">{editing && <><SheetHeader className="border-b p-5 pr-12"><SheetTitle>{editing.action === 'change' ? 'Change ' : 'Remove '}{editing.size.name}</SheetTitle><SheetDescription>Only a sample request. No real jobs or machines change.</SheetDescription></SheetHeader>{editing.action === 'change' ? <EditSize pool={pool} size={editing.size} onRequest={request} /> : <div className="space-y-4 p-5"><p className="text-sm text-muted-foreground">Workflows naming this size would need a different size. It stays listed until the main machine reports the removal.</p><Button size="sm" onClick={() => request({ kind: 'remove', name: editing.size.name })}>Request removal</Button></div>}</>}</SheetContent></Sheet>
  </>;
}
