import type { Pool } from '@/demo';

export type Picture = 'current' | 'stale' | 'unavailable';
export const pictureNames: Record<Picture, string> = { current: 'Current sample', stale: 'Main machine stopped checking in', unavailable: 'Read did not return · no earlier picture' };
export const githubPrice = { rate: 0.006, url: 'https://docs.github.com/en/billing/reference/actions-runner-pricing' };
export const exampleWorkflow = 'https://github.com/swenor-consulting/muster-prototype/blob/529b65919538254d54dc42d4ee2ddae30e9a5760/.github/workflows/ci.yml';

export type Job = { id: string; name: string; repository: string; workflow: string; size: string; wait: number | null; duration: number | null; machine: string; observedSecondsAgo: number; result: 'Passed' | 'Failed' | 'Not reported'; file?: string; memoryNotice?: true };

export const receipts: Job[] = [
  { id: 'check-106', name: 'Validate prototype', repository: 'swenor-consulting / muster-prototype', workflow: 'ci', size: '4c-16g', machine: 'oak-01', wait: 75, duration: 182, observedSecondsAgo: 121, result: 'Passed', file: exampleWorkflow },
  { id: 'api-71', name: 'Run checks', repository: 'willow-labs / api', workflow: 'Checks', size: '2c-4g', machine: 'cedar-02', wait: 41, duration: 89, observedSecondsAgo: 304, result: 'Passed' },
  { id: 'ui-35', name: 'Browser tests', repository: 'willow-labs / web', workflow: 'Tests', size: '4c-16g', machine: 'birch-03', wait: null, duration: null, observedSecondsAgo: 482, result: 'Failed', memoryNotice: true },
  { id: 'api-70', name: 'Build image', repository: 'willow-labs / api', workflow: 'Build', size: '4c-16g-docker', machine: 'oak-01', wait: null, duration: null, observedSecondsAgo: 840, result: 'Not reported' },
  { id: 'ui-32', name: 'Check types', repository: 'willow-labs / web', workflow: 'Checks', size: '2c-4g', machine: 'cedar-02', wait: 36, duration: 67, observedSecondsAgo: 950, result: 'Passed' },
];

export const recentReceipts = receipts.filter((job) => job.observedSecondsAgo <= 600);
export const recentByProject: Record<string, Job[]> = {};
for (const job of recentReceipts) (recentByProject[job.repository] ??= []).push(job);

export const waits = [
  { size: 'All sizes', recorded: 1184, half: 38, nine: 115, longest: 440 },
  { size: '2c-4g', recorded: 724, half: 29, nine: 83, longest: 236 },
  { size: '4c-16g', recorded: 438, half: 52, nine: 145, longest: 440 },
  { size: '4c-16g-docker', recorded: 22, half: 82, nine: 160, longest: 281 },
];

export const runningJobs = [
  { id: 'ui-36', name: 'Integration tests', repository: 'willow-labs / web', size: '4c-16g', machine: 'oak-01', measured: 6.8, held: 16 },
  { id: 'api-72', name: 'Check types', repository: 'willow-labs / api', size: '2c-4g', machine: 'cedar-02', measured: 2.1, held: 4 },
  { id: 'ui-37', name: 'Bundle check', repository: 'willow-labs / web', size: '2c-4g', machine: 'birch-03', measured: null, held: 4 },
];

export const unnamedWaits = [
  { id: 'wait-a', size: '4c-16g', wait: 130, reason: 'The machines this size fits on have work held for other jobs.', estimate: { seconds: 240, runs: 18, days: 7 } },
  { id: 'wait-b', size: '4c-16g', wait: 97, reason: null, estimate: null },
];
export const namedWaits = [
  { id: 'named-a', name: 'Run integration checks', repository: 'willow-labs / api', branch: 'sample-checks', pull: 42, size: '4c-16g' },
];
export const starting = [{ id: 'starting-a', machine: 'cedar-02', size: '2c-4g', time: 23 }];
export const liveSizes = ['2c-4g', '4c-16g', '4c-16g-docker'];
export const liveRoom = [
  { machine: 'oak-01', slots: [0, 0, 0], memory: { inUse: 20, held: 25, total: 32 }, processor: { inUse: 6, held: 9, total: 12 } },
  { machine: 'cedar-02', slots: [1, 0, null], memory: { inUse: 16, held: 25, total: 32 }, processor: { inUse: 3, held: 6, total: 8 } },
  { machine: 'birch-03', slots: [0, 0, null], memory: { inUse: 6, held: 12, total: 16 }, processor: { inUse: 1, held: 3, total: 4 } },
];

export const usage = [
  { days: 1, jobs: 314, minutes: 841, withoutTime: 9 },
  { days: 7, jobs: 1482, minutes: 4026, withoutTime: 28 },
  { days: 30, jobs: 6414, minutes: 18720, withoutTime: 96 },
];

export function pictureFor(pool: Pool, selected: Picture) {
  if (pool.id !== 'oak' || selected === 'unavailable') return 'unavailable';
  return pool.stale ? 'stale' : selected;
}
