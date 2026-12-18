---
title: "How Do We Know AI Actually Works?"
date: "2026-12-17"
description: "Before trusting an AI-generated test, run it against a bug you know is there. Can it spot a booking system that gives away the same seat twice?"
techStack: ["Python", "pytest", "Playwright"]
todo:
  priority: high
---

## What would change the decision?

Suppose the new generator catches more bugs, but books an appointment when the date is missing. That’s a reason to stop the release, even if the average score improves.

Before opening the held-out cases, set the limits for cost and delay. Block a release for any forbidden action or new critical miss. If the improvement is uncertain, keep the candidate under review and collect fresh cases. A small synthetic benchmark can justify the next experiment, not a promise about real bookings.

For another example of checking the outcome, see [The Form Filler That Checks](/projects/form-filler-that-checks/).
