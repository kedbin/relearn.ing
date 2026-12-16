---
title: "Who should get the next message?"
date: "2026-12-16"
summary: "Asking about an audio bug can look a lot like assigning it. In a test of our AI agent router, one extra check cut wrong handoffs from eleven to zero."
status: "Published"
category: "Relearn Engineering / AI agents"
highlights: []
audioUrl: "/audio/entry-077.mp3"
publish_social: false
linkedin: ""
threads: ""
draft: false
---

Suppose one AI agent is fixing the audio, another is testing the player and a third is writing release notes. You ask the main chat, *What would you check first if the sound cuts out again?*

The audio agent is the obvious match. Forward the question and you’ve just interrupted a repair to get advice you wanted from the main chat. Change the last sentence to *Fix the dropout and rerun the test* and now you **do** want the handoff.

In Herdr, I work in a **main chat**. It hands a project to a **coordinator**, who breaks it into smaller jobs for **leaf agents** like the audio worker. Each agent has its own terminal and conversation. That keeps test logs out of my chat, but a few projects running in parallel can leave a lot of sessions open.

My overseer uses Jev for two jobs:

- **Route a follow-up.** Find the session that already knows which files changed and which tests failed. Starting a duplicate spends tokens reading the same code and rediscovering the same bug.
- **Review stale sessions.** Tell a finished job from one that’s quiet because it’s waiting for input. Jev scores the evidence. Code decides which sessions are eligible to close.

The first mistake we had to fix was treating **who knows about this** as **who should act on it**.

## What does it cost to ask on every turn?

You could give a second language model the job list and ask it to explain where the message goes. Now every turn waits for another answer. If the model writes “Probably Audio, but I’d check with the user first,” what should the program do? Structured output saves you from parsing prose, but you still wait and pay for generation.

For a sense of scale, suppose a router reads 2,000 tokens and writes 80 at 40 tokens per second. That’s **two seconds just to write the decision**, before the main agent starts. At illustrative rates of $1 per million input tokens and $4 per million output tokens, that’s $2.32 per thousand turns.

[TypeSafe’s Jev](https://docs.typesafe.ai/concepts/how-to-build-with-system-one) is a different kind of model, called System One. You supply the possible answers. Instead of writing a reply, it scores several questions in parallel over the same context:

- **Choice:** Of the workers already here, which fits best? Say Audio gets 92% of the probability, Player 6% and Notes 2%. Someone has to win.
- **Yes or no, once per worker:** Is this a request to continue that worker’s assignment? Audio might get 35%. Every worker can score low.

At [the listed Jev 1.14 rate](https://docs.typesafe.ai/models) of $0.042 per million input tokens, 2,000 billed tokens cost **$0.000084 a turn**, or 8.4 cents per thousand. In 110 paired synthetic trials on 1.14, the median call took **80 milliseconds** with or without the extra questions. That’s measured call time, not a head-to-head race with the hypothetical generator. The rules that combine those scores run in ordinary code.

Pick a request or press **Replay**. Both packets follow the same route so you can see the difference in decision time alone. When Jev finishes, the example language model has written about three of its 80 tokens. Switch to v12 to see what changes when the ownership check goes away.

<div data-jev="sorter"></div>

## A faster model made more wrong suggestions

In our v12 overseer, a request could look enough like a follow-up to pass the general checks. The winning worker then got the recommendation. A high score for Audio told us very little about whether *anyone* should get the message.

We tried swapping Jev 1.14 for the 1.16 preview. On a 77-case regression test the median fell from 77 to 71 milliseconds. The preview also did better on separate arithmetic and date probes. But on those 77 routing cases it proposed **three wrong recipients** where 1.14 had proposed none.

So we changed the code. In v13, if the winner’s own yes score is below 70% or missing, the main agent sees a possible connection, not a recommendation to send. The runner-up doesn’t inherit the job.

We chose 70% after looking at earlier mistakes, then froze the rule and 36 new synthetic cases. We ran each case twice on the same model, **jev-1.16.0**:

- **v12:** 11 of 35 proposals named a worker who shouldn’t get the message. No wanted follow-ups were missed.
- **v13:** 0 of 22 proposals were wrong. Two wanted follow-ups were missed.

No messages were sent. Zero is a result on that small confirmation set, not a live error rate. The veto still let mistakes through on earlier cases. I’d rather have to say “send that to Audio” a second time than find out later that I redirected somebody’s work.

## Where other teams put the decision

Look at what happens *after* the scores come back. These public integrations give the same model very different jobs.

[dirien/jev-router](https://github.com/dirien/jev-router) sits between a coding assistant and its models. It can send a mechanical edit to a cheaper model, then raise the model tier if the request involves permissions or billing. The proxy changes which model answers. In contrast, [dsh-jev-subagent-dispatch](https://github.com/vitas/dsh-jev-subagent-dispatch) weighs effort, risk and how much of the codebase a change touches. It recommends a specialist. The main agent still has to delegate, as it does in Herdr.

Cline’s [jev-browser](https://github.com/cline/plugins/tree/main/plugins/jev-browser) gives Jev a list of visible controls and actions. It can pick a button to click or decide to stop. Cline still needs to check the final screenshot: stopping doesn’t mean the task succeeded.

Cline’s [jev-guard](https://github.com/cline/plugins/tree/main/plugins/jev-guard) runs **after** a tool returns. It can withhold part of the result from the agent, but it can’t undo the tool call. One detail was useful for our other problem: deciding which terminals to close.

## Can the worker next door get your tab closed?

Guard puts each chunk of text inside its own question. Imagine reading a worker’s last note, “Waiting for the test results,” next to six emphatic “Done” messages. Should changing those six messages change your confidence that the first job is finished?

We tried that on Jev 1.14 with twelve synthetic notes, varying the neighbouring text while holding the note under review fixed. With all the notes together, the biggest change in a score was **0.35**. With each note inside its own questions it was **0.06**. That measures sensitivity to neighbours, not how many tabs closed.

The v13 patch also checks things the model shouldn’t have to guess. The worker must belong directly to this coordinator. No usable final note? Leave the terminal open.

## Count the jobs that finish

[Audiala’s account of its travel assistant](https://audiala.com/blog/jev-in-production) is a good reason to keep testing past the router. Recognising a request to change “this plan” wasn’t enough. The assistant also needed to know which plan and which tools to make available. Audiala rolled back the switch after 23 minutes.

In a later comparison, median routing time fell from 382 to 294 milliseconds. Yet of 65 travel scenarios, **38 passed all three runs with the old router and only 33 with Jev**. They kept Jev for a narrower job: reranking places.

Before automating a handoff, write two requests about the same job. Make one a question and the other an instruction. If both land on the same desk, fix that before you time the trip.
