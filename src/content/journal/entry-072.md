---
title: "Talk the Context, Type the Constraints"
date: "2026-12-09"
summary: "Agents made it cheap to ramble at a computer and still get working code. Speech gets the context out about three times faster than a phone keyboard, but typing still wins anywhere one wrong word breaks the result."
status: "Published"
category: "AI Engineering / Agent Platforms"
highlights:
  - "Speech was 2.9× faster than a phone keyboard in Stanford and Baidu's test. Planning time doesn't shrink, so composing gains are closer to Gould's 20–65%."
  - "Hex runs Cohere Transcribe 2 Nano on my GPU: a 2 min 16 s dictation was done 164 ms after I let go of the key."
  - "In a 919-student study, unedited voice prompts failed more often on the first try than typed ones. Editing the transcript closed the gap."
audioUrl: "https://audio.relearn.ing/entry-072.mp3"
publish_social: false
linkedin: |
  Talk the Context, Type the Constraints
  
  Full article:
  
  https://relearn.ing/journal/entry-072/
threads: |
  Talk the Context, Type the Constraints
  
  relearn.ing/journal/entry-072/
draft: false
---

For most of the last two years, I wrote prompts the way I write commit messages: short, because typing is slow and I wanted to get back to the code. Agents changed what pays off. The model can sort through a messy paragraph. What it can't do is guess the constraint I didn't bother to type.

So I've been talking to my agents. I hold a key, describe the problem out loud the way I'd explain it to a colleague, and let go. A local model turns that into text in a fraction of a second. This site already talks the other way: most entries come with narration in my own cloned voice. This entry is about both directions, and about the evidence for and against doing more of it.

The [figure at the top](#voice-lab) runs a 17 MB speech model in your browser. It transcribes the opening of the last entry's narration, then plays it back word by word.

## The site already talks

Narration started with Chatterbox Turbo. In [entry 045](/journal/entry-045/) I moved voice cloning to Qwen3-TTS for better prosody, then had to tune it to run fast enough on an AMD card. Since [entry 066](/journal/entry-066/), narration comes from Breeze TTS 2 reading in my own recorded voice. The MP3s go to Cloudflare R2 and play from `audio.relearn.ing`.

The lesson that stuck wasn't about models. A written entry read aloud word for word sounds stiff, so the narration pipeline rewrote each entry into a script about half as long, with shorter sentences and fewer parentheses. Writing for the ear is a different job than writing for the eye.

Talking to an agent is the same lesson run in reverse. What I say is wordier and looser than what I'd type. The question is whether the agent can do that cleanup for me.

## Hex: the other direction

For speech to text I use [Hex](https://github.com/anomalyco/hex), a local dictation app: hold a shortcut, speak, and it pastes the text wherever the cursor is. I run a private fork based on Hex 3.7.0 with a couple of patches on top.

The model I use for dictation is **Cohere Transcribe 2 Nano**: 0.45 billion parameters, quantized to Q8_0, a 528 MB GGUF file. It runs through transcribe.cpp on Vulkan, on my Radeon RX 9070 XT. From today's logs:

- After a restart, the model loaded and was prewarmed in **550 ms**. The next prewarm took 24 ms.
- A two-second dictation was text **26 ms** after I let go of the key.
- A dictation of 2 minutes 16 seconds was transcribed in eight chunks while I was still talking. The whole job finished **164 ms** after I let go.

The published English word error rate for this file is 1.59% on LibriSpeech test-clean and 4.05% on FLEURS. Those are transcribe.cpp's benchmark figures, measured on CUDA, not on my machine.

The other patch is for Hex's Annotate mode, which records the screen while you draw and talk. I patched transcribe.cpp so IBM's **Granite Speech 5** returns a start and end time for every word, at 80 ms resolution, from its CTC output. That lets Annotate line up what I said with what I was circling at the time. It's a small change, but it's what turns a recording into something an agent can point back into.

## Is talking really faster?

On raw entry speed, yes. In [a Stanford, University of Washington and Baidu study](https://hci.stanford.edu/research/speech/), speech input on a phone was 2.9 times faster than the iPhone keyboard for English: 153 words per minute against 52. It also had fewer errors after correction. Andrej Karpathy's original description of [vibe coding](https://simonwillison.net/2025/Feb/6/andrej-karpathy/) included "I just talk to Composer with SuperWhisper," so this habit isn't unusual anymore.

There's some evidence that speech changes how much people say, too. In a study of 40 people comparing [speech and typing for generative AI tasks](https://doi.org/10.1145/3816046.3816224), the speech group sent more prompts and longer follow-ups without reporting a higher workload. That's the effect I want: more of the context that never made it into a typed prompt.

## Where the speedup goes

Entry speed is only part of a prompt. [Fig. 02](#typing-vs-talking) breaks the time into three parts.

**Thinking doesn't get faster.** In John Gould's dictation studies at IBM in 1978, planning took about [two-thirds of composition time](https://journals.sagepub.com/doi/10.1177/001872087802000415) whether people wrote or dictated. Experienced executives were 20 to 65% faster dictating than writing, nowhere near the fivefold gap their raw output rates suggested. Set the planning share in Fig. 02 to two-thirds and the 3× advantage drops to about 1.2×.

**Unedited speech fails more often.** In a [study of 919 programming students](https://arxiv.org/abs/2607.05808), typed prompts were more likely to work on the first try than unedited voice prompts, on two of three problems. When students edited their transcripts before sending, the difference went away. Most students preferred to type anyway.

**Exact strings are where speech hurts most.** File paths, flags, identifiers and version numbers are where one wrong word breaks the result. [Lost in Transcription](https://arxiv.org/abs/2601.15339) measured how speech recognition errors derail code search: retrieval scored 87.2 with the original queries, 81.6 after transcription, and 83.8 after an LLM tried to repair the transcript. The repair helped, but it didn't get all the way back.

**Speech-native models aren't a shortcut yet.** A 2026 dataset of spoken prompts, [Do What I Say](https://arxiv.org/abs/2603.09881), found that text prompts consistently beat spoken ones when the model had to produce text. For now, I'd rather transcribe, read what was transcribed, and send text.

## Who pays for the speedup

**Recognizers don't hear everyone equally.** A [2020 PNAS study](https://www.pnas.org/doi/10.1073/pnas.1915768117) tested five commercial systems in 2018. The average word error rate was 0.35 for Black speakers and 0.19 for white speakers. Those systems have improved since, but the point stands: the bandwidth gain is smaller when the model mishears you.

**Talking isn't private.** Landay, one of the Stanford authors, pointed out that in a meeting or in bed next to a sleeping partner, typing still makes more sense. People in [Moorthy and Vu's survey](https://doi.org/10.1080/10447318.2014.986642) preferred to use voice assistants at home and hesitated to speak private information even there. An open office is a bad place to dictate a bug report about a customer.

**Voices get tired.** In [a 2007 study](https://www.isca-archive.org/interspeech_2007/bruijn07_interspeech.html), two hours of speech recognition use raised speakers' pitch, a common sign of vocal fatigue. That study is small and the software is old, but I'd rather not dictate for eight hours a day to find out.

## A speech model small enough to embed

Cactus Compute released [Whistle](https://www.cactuscompute.com/blog/whistle) on October 2. It's an Apache-2.0 speech-to-text model in a single 16.9 MB file. It covers seven languages and returns timestamps for each word. It runs on the same engine as Needle 3, Cactus's tool-calling model, so one runtime could go from a voice clip to a tool call. That engine ships a WebAssembly build, which is what Fig. 01 uses.

Cactus says Whistle mostly beats Whisper base at a ninth of the file size. Check that claim before you repeat it. Whistle does lead on both LibriSpeech splits. But [an independent read of the Whisper paper](https://ai.satyajit.si/articles/whistle-stt) puts Whisper base slightly ahead on the FLEURS average Cactus charted, and ahead on TED-LIUM, AMI and MLS.

Here's what I saw on my own narration. Without a hint, Whistle heard "you watch the Jitsumach." With "jiu-jitsu" in its vocabulary hint, it spelled the sport right but heard "you watched Jiu-jitsu match": 2 of 36 words wrong instead of 3. In Chromium on my desktop, it transcribed the 11.8-second clip in under 2 seconds on one CPU thread. A hint fixes the name you gave it, not the small words around it. That's the same job Hex's vocabulary list does, and it's why I keep one.

## Talk the context, type the constraints

Here's how I'm splitting the work for now:

- **Talk the why.** What I'm trying to do, what I already tried, what bothers me about the current approach. This is the context I used to leave out because it took too long to type.
- **Type or paste the exact parts.** Paths, commands, identifiers, numbers. If one wrong word breaks it, it doesn't go through the microphone.
- **Read the transcript before sending.** In the student study, that one step closed the gap.
- **Keep a vocabulary list.** Project names and libraries are exactly the words a general model has never heard.
- **Notice where I am.** In a shared room, or in the evening when my voice is tired, I type.

Next, I want to close the loop: have an agent's short report read back to me in the same voice that narrates this site, so I can review work without looking at the screen. If it's as easy to listen to as the narration, the keyboard becomes the place for precise edits rather than the only way to talk to the agent.
