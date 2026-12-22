// Writes results.json: what this CI run's test suites did, for https://cristiancode.dev.
// The "results" job of the CI workflow runs it on every push to main and uploads the file to the
// "ci-results" release, a public address that needs no token.
//
//   node scripts/ci-results.mjs <reports folder> <suite>.<runner> [<suite>.<runner> ...]
//
// Each test step saves its output as <reports folder>/<suite>.<runner>.txt. The counts come from
// the summary the runner prints. A suite with no summary (it never ran, or it crashed) is written
// with null counts, so the site says so instead of leaving it out.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const FORMAT = 'cristiancode.dev/ci-results@1';

const last = (text, pattern) => [...text.matchAll(pattern)].at(-1);
const count = (text, pattern) => Number(last(text, pattern)?.[1] ?? 0);
const labelled = (text, label) => count(text, new RegExp(`(\\d+) ${label}\\b`, 'g'));

const RUNNERS = {
  // "Tests  1 failed | 45 passed | 2 skipped (48)"
  vitest(text) {
    const summary = last(text, /^\s*Tests\s+(\d.*?)\s*\((\d+)\)\s*$/gm);
    if (!summary) return null;
    const failed = labelled(summary[1], 'failed');
    const skipped = labelled(summary[1], 'skipped') + labelled(summary[1], 'todo');
    return { passed: Number(summary[2]) - failed - skipped, failed, skipped };
  },
  // node --test: "ℹ pass 34", one line per count
  node(text) {
    const line = (name) => count(text, new RegExp(`^(?:ℹ|#) ${name} (\\d+)\\s*$`, 'gm'));
    if (!/^(?:ℹ|#) tests \d+\s*$/m.test(text)) return null;
    return { passed: line('pass'), failed: line('fail') + line('cancelled'), skipped: line('skipped') + line('todo') };
  },
  // "Executed 76 of 78 (1 FAILED) (skipped 2)", rewritten as it goes: the last one counts
  karma(text) {
    const summary = last(text, /Executed (\d+) of (\d+)([^\n]*)/g);
    if (!summary) return null;
    const failed = count(summary[3], /\((\d+) FAILED\)/g);
    return { passed: Number(summary[1]) - failed, failed, skipped: Number(summary[2]) - Number(summary[1]) };
  },
  // "  1 failed", "  2 skipped", "  4 passed (19.1s)", one line per count; flaky passed on a retry
  playwright(text) {
    const line = (name) => count(text, new RegExp(`^ {2}(\\d+) ${name}(?: \\(.*\\))?\\s*$`, 'gm'));
    const result = {
      passed: line('passed') + line('flaky'),
      failed: line('failed') + line('interrupted'),
      skipped: line('skipped') + line('did not run'),
    };
    return result.passed + result.failed + result.skipped ? result : null;
  },
  // "8/8 Flows Passed in 3m 15s" or "1/8 Flows Failed"
  maestro(text) {
    const summary = last(text, /(\d+)\/(\d+) Flows? (Passed|Failed)/g);
    if (!summary) return null;
    const [some, total] = [Number(summary[1]), Number(summary[2])];
    const failed = summary[3] === 'Failed' ? some : total - some;
    return { passed: total - failed, failed, skipped: 0 };
  },
  // Obrador Mel's whole conversations: "scored 31 pass 31 fail 0 skipped 1"
  conversations(text) {
    const summary = last(text, /^scored \d+ pass (\d+) fail (\d+)(?: skipped (\d+))?\s*$/gm);
    return summary && { passed: Number(summary[1]), failed: Number(summary[2]), skipped: Number(summary[3] ?? 0) };
  },
};

/** The counts in a runner's saved output, or null when it printed no summary. */
export function readCounts(runner, output) {
  if (!Object.hasOwn(RUNNERS, runner)) throw new Error(`Unknown test runner: ${runner}`);
  // Colours and cursor moves
  return RUNNERS[runner](output.replace(/\x1b\[[0-9;]*[A-Za-z]/g, '')) ?? null;
}

export function readSuite(folder, name) {
  const [suite, runner] = name.split('.');
  const file = path.join(folder, `${name}.txt`);
  const counts = readCounts(runner, fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '');
  return { suite, ...(counts ?? { passed: null, failed: null, skipped: null }) };
}

function main([folder, ...names]) {
  const { GITHUB_REPOSITORY: repo, GITHUB_SHA: commit, GITHUB_RUN_ID: runId, NEEDS } = process.env;
  const jobs = Object.values(JSON.parse(NEEDS));
  const results = {
    format: FORMAT,
    repo,
    commit,
    date: new Date().toISOString(),
    run: `https://github.com/${repo}/actions/runs/${runId}`,
    runNumber: Number(process.env.GITHUB_RUN_NUMBER),
    // Every job, so a failed lint or build shows even when all the tests passed
    success: jobs.every((job) => job.result === 'success'),
    suites: names.map((name) => readSuite(folder, name)),
    // Agent evals, when a run publishes them: { name, model, date, cases, passed }
    evals: [],
  };
  for (const { suite, passed } of results.suites) {
    if (passed === null) console.log(`::warning::No test summary found for the "${suite}" suite.`);
  }
  fs.writeFileSync('results.json', `${JSON.stringify(results, null, 2)}\n`);
  console.log(JSON.stringify(results, null, 2));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main(process.argv.slice(2));
