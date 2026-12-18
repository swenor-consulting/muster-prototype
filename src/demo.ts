import { initialReport, type Report } from '@/report';

export type Memory = { inUse: number; held: number; total: number };
export type Machine = {
  id: string;
  name: string;
  state: 'Ready' | 'Offline' | 'Paused';
  processors: number;
  memory: Memory | null;
  jobs: number | null;
  version: string | null;
  fits: { size: string; jobs: number | null }[];
  pendingPause?: 'pause' | 'resume';
  drained?: boolean;
};
export type Removal = { machineId: string; name: string; choice: 'now' | 'after-job'; needsSiteFinish?: boolean };

export type FinishedJob = {
  name: string;
  project: string;
  machine: string;
  result: 'Passed' | 'Failed';
  finished: string;
};

export type Pool = {
  id: string;
  name: string;
  managed: boolean;
  main: string;
  freshness: string;
  stale: boolean;
  machines: Machine[];
  running: number | null;
  waiting: number | null;
  longestWait: number | null;
  typicalWait: number | null;
  waitTarget: number;
  answer: 'within-target' | 'over-target' | null;
  report: Report;
  app: { name: string; organization: string } | null;
  finished: FinishedJob[];
  removals: Removal[];
  removed: Pick<Machine, 'id' | 'name'>[];
};

const sizesThatFit = (small: number | null, medium: number | null, docker: number | null) => [
  { size: '2c-4g', jobs: small }, { size: '4c-16g', jobs: medium }, { size: '4c-16g-docker', jobs: docker },
];

export const sampleApp = { name: 'Willow Builds', organization: 'willow-labs' };
export const sampleUpdate = { older: 'v0.8.2', newer: 'v0.9.0' };

export const initialPools: Pool[] = [
  {
    id: 'oak', name: 'Oak', managed: true, main: 'oak-01', freshness: '4 s ago', stale: false,
    running: 7, waiting: 2, longestWait: 130, typicalWait: 38, waitTarget: 300, answer: 'within-target', report: initialReport('oak'), app: sampleApp, removals: [], removed: [],
    machines: [
      { id: 'oak-01', name: 'oak-01', state: 'Ready', processors: 12, memory: { inUse: 20, held: 25, total: 32 }, jobs: 3, version: 'v0.9.0', fits: sizesThatFit(6, 2, 0) },
      { id: 'cedar-02', name: 'cedar-02', state: 'Ready', processors: 8, memory: { inUse: 16, held: 25, total: 32 }, jobs: 3, version: 'v0.9.0', fits: sizesThatFit(4, 2, null) },
      { id: 'birch-03', name: 'birch-03', state: 'Ready', processors: 4, memory: { inUse: 6, held: 12, total: 16 }, jobs: 1, version: 'v0.9.0', fits: sizesThatFit(2, 1, null) },
      { id: 'pine-04', name: 'pine-04', state: 'Offline', processors: 4, memory: null, jobs: null, version: null, fits: [] },
    ],
    finished: [
      { name: 'Build and test', project: 'willow-labs / web', machine: 'oak-01', result: 'Passed', finished: '2 min ago' },
      { name: 'Run checks', project: 'willow-labs / api', machine: 'cedar-02', result: 'Passed', finished: '5 min ago' },
      { name: 'Browser tests', project: 'willow-labs / web', machine: 'birch-03', result: 'Failed', finished: '8 min ago' },
    ],
  },
  {
    id: 'studio', name: 'Studio', managed: false, main: 'studio-01', freshness: '2 h ago', stale: true,
    running: null, waiting: null, longestWait: null, typicalWait: null, waitTarget: 300, answer: null, report: initialReport('studio'), app: null, removals: [], removed: [],
    machines: [{ id: 'studio-01', name: 'studio-01', state: 'Ready', processors: 8, memory: null, jobs: null, version: 'v0.8.2', fits: [] }],
    finished: [],
  },
];

export function canRemoveAfterJob(pool: Pool, machine: Machine) {
  return pool.managed && machine.id !== pool.main && machine.state !== 'Offline' && !pool.stale && machine.version === sampleUpdate.newer;
}

export function nextSampleMachine(pool: Pool): Machine {
  const name = 'elm-' + String(pool.machines.length + pool.removed.length + 1).padStart(2, '0');
  return { id: name, name, state: 'Ready', processors: 2, memory: { inUse: 0, held: 0, total: 2 }, jobs: 0, version: 'v0.9.0', fits: sizesThatFit(0, 0, 0) };
}

export function duration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  if (!minutes) return rest + ' s';
  return minutes + ' min' + (rest ? ' ' + rest + ' s' : '');
}
