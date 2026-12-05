---
title: "Unkernel Puts a Linux Sandbox Where the Agent Already Runs"
date: "2026-12-04"
summary: "Unkernel got people running Linux in a browser tab within weeks of its first release. Boxer and WebVM show what made this launch different: a demo anyone could open, familiar Linux packages, and an open engine other projects could embed."
status: "Published"
category: "AI Engineering / Agent Platforms"
highlights:
  - "Open unkernel.dev in a supported browser and boot Linux on your own device. No install, account, or remote machine to provision."
  - "Boxer starts from a Dockerfile. WebVM already demos Linux in a tab. Unkernel paired that easy first try with an open engine others could embed."
  - "Trynix and Peerd adopted it in November. That's evidence of early reuse, not proof that it replaces a production isolation boundary."
publish_social: false
linkedin: |
  Unkernel Puts a Linux Sandbox Where the Agent Already Runs
  
  Full article:
  
  https://relearn.ing/journal/entry-070/
threads: |
  Unkernel Puts a Linux Sandbox Where the Agent Already Runs
  
  relearn.ing/journal/entry-070/
draft: false
---

In the [last entry](/journal/entry-069/), Pi on my phone handed work to an agent on a laptop because that's where the checkout and tools lived. That still makes sense for a long build. But if all I want is to see whether a patch passes a small test, does the browser need to ask another machine for a shell?

Open [unkernel.dev](https://unkernel.dev/) in a supported browser and there's a Linux desktop with a shell. No account, no Docker install, no remote machine to provision. The page downloads a kernel and a system image, and your device runs them. The hosted demo can route guest internet traffic through a proxy, but the commands themselves aren't running on that proxy.

The [terminal on this page](#run-linux) uses the same WTerm renderer with a smaller BusyBox guest. Boot it and type `uname -a`. The guest runs in your browser, with networking off and no folder from your device mounted into it.

## A demo people could pass around

[Unkernel's first tagged release](https://github.com/pithings/unkernel/releases/tag/v0.1.0-261115-26d0873) went up November 15. On November 23, Farid Zakaria [showed Trynix running Firefox inside Firefox](https://fzakaria.com/2026/11/23/2035-came-early/) after switching it from QEMU in the browser to Unkernel. That demo drew over a thousand points on [Hacker News](https://news.ycombinator.com/item?id=50624497). On November 28, [Peerd merged its switch from CheerpX to Unkernel](https://github.com/NotASithLord/peerd/pull/646). An [Agent Mesh issue](https://github.com/google/agentmesh/issues/973) proposes doing something similar; that one isn't a shipped integration.

That's a lot to happen in two weeks. The Firefox trick got people to look. What seems more important is what they could do next: send a link so someone else could try it, or take the same open engine and TypeScript SDK and put Linux inside their own app. Trynix and Peerd are early examples of that second step, not proof that Unkernel has won the sandbox market.

## What runs where

**The app** starts the guest from a TypeScript SDK. The same kernel module runs in Node and supported browsers. You don't need Docker, a local daemon, or access to hardware virtualization to boot it.

**The kernel** is Linux compiled to WebAssembly. Scheduling, memory management, and filesystems like ext4 run as compiled kernel code. Unkernel isn't reimplementing those Linux interfaces from scratch.

**The programs** are ordinary ARM64 Linux binaries. They run through `kwemu`, an emulator that compiles hot code to Wasm at runtime. That's how familiar Alpine and Debian packages run without being ported to Wasm one by one. It also explains why a quick boot doesn't make a big compile quick.

```text
Browser or Node app
  → Unkernel SDK: commands, files, optional network
    → Linux kernel compiled to Wasm
      → ARM64 Linux programs via kwemu
```

## What the earlier projects asked you to do first

**[Boxer](https://github.com/dphilla/boxer)** starts with a Dockerfile. Its pitch is to turn an existing workload into a portable Wasm distribution, and its README walks you through `box build`. That's useful if packaging an app is the job. It's more work if you just want to see what a Wasm environment can do. The project's [build issue](https://github.com/dphilla/boxer/issues/3) shows people trying to do exactly that and hitting a missing dependency; a static build of that dependency was later made available. That's a concrete difference in how easy the projects were to try, not a verdict on Boxer's design or adoption.

**[WebVM](https://github.com/leaningtech/webvm)** is the better counterexample. It already puts a working Linux environment in a tab, so Unkernel can't claim the browser demo as a first. WebVM's CheerpX engine translates x86 code to Wasm and emulates Linux syscalls. Unkernel compiles Linux itself and emulates the ARM64 programs. For someone building on it, there's another practical difference: WebVM's demo is open source, but [the CheerpX engine is proprietary](https://github.com/leaningtech/cheerpx-meta). Unkernel publishes its engine and SDK, so you can inspect and ship the code behind the demo.

What I'd take from the launch: Unkernel let people try Linux before asking them to learn a packaging workflow or commit to a runtime. They could open a link, use the shell and package manager they already knew, then embed the engine if it solved a problem. A browser tutorial can use familiar Debian tools without spinning up a machine per reader. A coding agent can use those same tools for a quick check without sending the job to a remote worker.

## A fast prompt isn't a finished task

The [project reports](https://github.com/pithings/unkernel#-performance) about 70 ms from kernel start to `/init` and about 0.3 seconds from Node launch to an Alpine prompt. Its browser demo downloads roughly 10 MB. Those are upstream figures, not my measurements or a head-to-head with Firecracker. The same README says CPU-heavy programs lag native execution.

For an agent, I'd time from clicking **Run** to getting a test result I can use. Count the image download on a first visit, copying files in, and dependency setup. Run it again warm. A subsecond shell is useful, but it doesn't tell me whether the browser beats sending the job to a laptop that already has the dependencies.

## Keep the doors separate

The SDK leaves networking off unless the app supplies a backend; the stock CLI enables networking over host sockets. The SDK can also expose a host directory to the guest. A read-only mount prevents writes through that mount, but it still lets the guest read everything you put there.

For a patch preview, I'd start with a fresh guest, copy in only the files it needs, and leave credentials and networking out. I'd return the test result and the diff rather than give the guest a live checkout. That's a useful limit on what an agent can accidentally touch. It isn't evidence that this setup is a substitute for a hardened [gVisor](https://gvisor.dev/docs/) or [Firecracker](https://firecracker-microvm.github.io/) deployment running hostile workloads from multiple tenants.

## Next: one patch, not a fleet

I'd try one small fixture and the same test in two places: a local browser guest and the laptop agent from the last entry. Can the browser give me a useful verdict without a remote worker, a live checkout, or credentials in the guest?

If it can, I'd keep the quick check in the tab and hand the full build back to the laptop. Unkernel doesn't have to replace that machine. It just gives me fewer reasons to wake it up.
