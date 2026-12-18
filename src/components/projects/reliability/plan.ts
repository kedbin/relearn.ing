export const months = [
  {
    title: 'Build a Python evaluation harness',
    question: 'Would the test catch the bug?',
    tasks: [
      ['rule', 'Write the rule: cancelling twice must leave exactly one seat open.'],
      ['variants', 'Build both schedulers in Python. Test the expected counts independently.'],
      ['fixtures', 'Run both hand-written JSON plans against both versions with pytest. Check all four verdicts.'],
      ['stories', 'Write five fictional stories with expected changes and forbidden actions. Save one trace and the verdict table.'],
      ['explain', 'Record a 90-second explanation of the false pass.'],
      ['runner', 'Reject unknown actions in a typed API. Store one job per request ID in SQLite.'],
      ['replay', 'Replay approved actions in isolated Playwright sessions in CI. Save the first model-generated miss separately from hand-built examples.'],
    ],
  },
  {
    title: 'Version the dataset and graders',
    question: 'Who checks the answer key?',
    tasks: [
      ['split', 'Aim for 60 stories. Split by rule family: 24 for development, 12 for calibration and 24 hidden until evaluation. Freeze IDs and policy versions.'],
      ['reference', 'Verify every reference test passes on clean code and fails at the intended check on faulty code. Reserve six hidden stories that require clarification.'],
      ['grade', 'Grade state changes in code. Blind-review explanations against a rubric, record disagreements and disclose any single-reviewer limits.'],
    ],
  },
  {
    title: 'Compare generators and deploy',
    question: 'Does looking up the policy help?',
    tasks: [
      ['arms', 'Compare a fixed policy pack with retrieval plus one repair. Hold the model and budget constant. Try retrieval alone on development cases.'],
      ['freeze', 'Pilot five cases, set a spending cap and freeze release rules. Interleave three runs per version on each hidden case.'],
      ['decision', 'Report paired differences and uncertainty by rule family, unsafe actions, clarifications, p95 latency and cost per success. Write a release decision.'],
      ['deploy', 'Deploy a restricted synthetic demo and worker. Check rollback and expose only sanitized replays.'],
    ],
  },
  {
    title: 'Practise production reliability',
    question: 'How would we notice a silent failure?',
    tasks: [
      ['retry', 'Kill a worker mid-request. Verify a retry cannot restore another seat.'],
      ['load', 'Simulate concurrent bookings. Trace queue delay and measure one fix under the same load.'],
      ['canary', 'Schedule a known cancellation. Trigger an alert on wrong capacity, roll back and verify the next run. Document the drill.'],
    ],
  },
  {
    title: 'Trace multi-agent failures and recovery',
    question: 'What happens when two agents retry the same job?',
    tasks: [
      ['handoff', 'Give a planner and executor one request ID. Trace the policy, arguments and state across their handoff.'],
      ['outage', 'Drop the acknowledgement after cancellation. Replay duplicate and out-of-order messages; verify one state change.'],
      ['recover', 'Cap retries, route uncertain outcomes to review and replay the failure as a regression test.'],
    ],
  },
  {
    title: 'Publish the evidence',
    question: 'Could someone else reproduce the decision?',
    tasks: [
      ['release', 'Package a replay command, dataset card, versioned traces and decision memo. Ask someone to reproduce a miss.'],
      ['walkthrough', 'Record a three-minute interview walkthrough: show both traces, explain the trade-off and name evidence that would reverse the decision.'],
      ['limits', 'Publish the case study with limitations, unresolved failures and a proposal for fresh evaluation cases.'],
    ],
  },
] as const;

export function progress(ids: string[], completed: unknown) {
  const saved = new Set(Array.isArray(completed) ? completed : []);
  const done = ids.filter(id => saved.has(id));
  return { done, next: ids.find(id => !saved.has(id)) };
}
