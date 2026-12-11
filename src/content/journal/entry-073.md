---
title: "Humans After the Genie"
date: "2026-12-10"
summary: "I asked AI agents to help make a short film about where I fit as a software engineer when AI can write so much of the code. The film gave me three things to take into my next pull request."
status: "Published"
category: "AI Engineering / Agent Platforms"
highlights:
  - "Write down what must never break before asking an agent to make a change."
  - "Prove the check catches the failure, then let CI run it on every change."
  - "Decide when to stop a rollout before it starts, and keep a person accountable for the call."
publish_social: false
linkedin: |
  Where do I fit as a software engineer when AI can write so much of the code? I asked my agents to help me make a short film to think it through.
  https://relearn.ing/journal/entry-073/
threads: |
  I asked my agents to help me make a short film about what software engineers still own when AI writes the code.
  https://relearn.ing/journal/entry-073/
draft: false
---

I’ve been struggling to figure out where I fit as a software engineer when AI can write so much of the code. The old answer was easy to see: I wrote the change, I worked through the bugs, and I learned how the system behaved along the way. When an agent can hand me a finished-looking diff in minutes, it’s less obvious what part of that work I still own.

I asked my agents to help me make a three-minute animated film about it. It’s called *Humans After the Genie*.

## The genie does what you ask

In [a conversation with The Pragmatic Engineer](https://youtu.be/aSXaxOdVtAQ), Kent Beck compared AI coding tools to a genie: it grants the wish, but what you get may not be what you meant.

The film gives the genie a simple wish: make checkout faster. It does. It also drops the protection that keeps a retry from charging the customer twice. Then we put a human in front of every change and ask them to approve it. By the four-hundredth stamp, the approval looks less like judgment and more like another step in the pipeline.

That’s the part I wanted to get right. I don’t want my answer to “What do engineers still do?” to be “Click approve more carefully.” Here’s what I’d rather put in my next AI-assisted PR.

## 1. Rules first

Write down the goal **and** what must never break before the agent starts. “Checkout under a second” tells it what to improve. “Retrying the same checkout must never charge the customer twice” tells it what it cannot trade away to get there. If I can’t name that constraint, the agent and I aren’t ready to call the change done.

## 2. Prove, then automate

Write a check that exercises the retry. Temporarily remove the duplicate-charge protection and watch the test fail for the reason you expected. Restore the protection and watch it pass. Then give the check to CI so it runs on every relevant change without another rubber stamp.

That red-to-green sequence proves something narrow and useful: the check catches **this** failure. It doesn’t prove the whole change is safe.

## 3. Own the skills

Before starting the canary, agree on what would make you stop and who has the authority to stop it. In the film, checkout gets faster and the double-charge check stays green, but card declines climb. Someone has to decide that faster isn’t worth that trade. Roll back, fix the problem, run the canary again, and write down the evidence that made you comfortable shipping.

This is also how I want to keep learning. If I can’t explain why a signal matters or what I’d do when it moves, I haven’t saved judgment by handing it off. I’ve just stopped practising it.

## The film caught us doing the same thing

One workprint decoded cleanly and hit its loudness target. The agents had done real verification. I pressed play, and the opening stamp avalanche was silent. The loudness check told us about the whole mix; it couldn’t tell us whether the sound that made the opening work was there. For the next cut, we checked the opening itself against the version that had the right sound.

That’s where I think I fit, at least for now. Not in typing every line, and not in approving everything. In saying what matters, making it possible to check, and staying responsible for the call when the check isn’t enough.
