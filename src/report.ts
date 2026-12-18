export type Condition = 'main-missing' | 'machine-missing' | 'size-fits-nowhere' | 'similar-size';
export type Problem = { condition: Condition; subject?: string; machineId?: string; first: string; last: string; ended?: string };
export type Evidence = 'current' | 'not-reported' | 'too-large' | 'unknown';
export type Example = Evidence | 'no-fit' | 'similar-size' | 'uncovered' | 'covered';
export const noFitSize = '8c-64g';
export type Report = { evidence: Evidence; queueIncomplete: boolean; problems: Problem[]; dismissed: string[]; minutes: number };

export const evidenceCopy: Partial<Record<Evidence, string>> = {
  'not-reported': 'This version of the main machine doesn’t report pool problems.',
  'too-large': 'The problem report is too large to show.',
  unknown: 'The pool doesn’t know whether the job size fits right now.',
};

export const exampleNames: Record<Example, string> = {
  current: 'Checked, no problems',
  'not-reported': 'Older main-machine version',
  'too-large': 'Problem report too large',
  unknown: 'Could not check a job size',
  uncovered: 'Read did not cover the repository',
  covered: 'Covered read no longer shows the job',
  'no-fit': 'A job size fits nowhere',
  'similar-size': 'A job asked for a similar size',
};

export function initialReport(poolId: string): Report {
  const problem: Problem = poolId === 'oak'
    ? { condition: 'machine-missing', subject: 'pine-04', machineId: 'pine-04', first: '09:34', last: '09:42' }
    : { condition: 'main-missing', first: '07:42', last: '07:42' };
  return { evidence: poolId === 'oak' ? 'current' : 'not-reported', queueIncomplete: false, minutes: 582, dismissed: [], problems: [problem] };
}

const stamp = (minutes: number) => String(Math.floor(minutes / 60) % 24).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0');
export const problemKey = ({ condition, subject, machineId }: Problem) => condition + ':' + (machineId ?? subject ?? '');
export const openProblems = (report: Report) => report.problems.filter((problem) => !problem.ended);
export const problemCount = (report: Report) => report.problems.reduce((count, problem) => count + (problem.ended ? 0 : 1), 0);

export function applyExample(report: Report, example: Example) {
  const minutes = report.minutes + 1;
  const at = stamp(minutes);
  const queueOnly = example === 'uncovered' || example === 'covered';
  const evidence = queueOnly ? report.evidence : example === 'no-fit' || example === 'similar-size' ? 'current' : example;
  const queueIncomplete = example === 'uncovered' || (report.queueIncomplete && example !== 'covered' && example !== 'similar-size');
  const candidate: Problem | null = example === 'no-fit'
    ? { condition: 'size-fits-nowhere', subject: noFitSize, first: at, last: at }
    : example === 'similar-size' && !report.dismissed.includes('4c-16gb')
      ? { condition: 'similar-size', subject: '4c-16gb', first: at, last: at } : null;
  const started: Problem[] = [];
  const ended: Problem[] = [];
  let repeated = false;
  const problems = report.problems.map((problem) => {
    if (problem.ended) return problem;
    if (candidate && problemKey(candidate) === problemKey(problem)) {
      repeated = true;
      return { ...problem, last: at };
    }
    const checkedAndAbsent = problem.condition === 'similar-size' ? example === 'covered'
      : !queueOnly && (problem.condition === 'main-missing' || evidence === 'current' || (evidence === 'unknown' && problem.condition === 'machine-missing'));
    if (!checkedAndAbsent) return problem;
    const closed = { ...problem, ended: at };
    ended.push(closed);
    return closed;
  });
  if (candidate && !repeated) {
    problems.unshift(candidate);
    started.push(candidate);
  }
  return { report: { ...report, evidence, queueIncomplete, minutes, problems }, started, ended };
}

export function dismissQuestion(report: Report, subject: string): Report {
  return {
    ...report, dismissed: [...report.dismissed, subject],
    problems: report.problems.filter((problem) => problem.condition !== 'similar-size' || problem.subject !== subject || problem.ended),
  };
}
