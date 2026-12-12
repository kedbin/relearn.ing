---
title: "The wheels are windows now"
date: "2026-12-11"
summary: "Take apart a toy car and build a plane. Then try it with a voice: keep the speaker, change the words. What exactly are we taking apart?"
status: "Published"
category: "AI Engineering / Representation"
highlights: []
audioUrl: "/representations/entry-074.mp3"
publish_social: false
linkedin: "The wheels are windows now · https://relearn.ing/journal/entry-074/"
threads: "The wheels are windows now · https://relearn.ing/journal/entry-074/"
draft: false
---

My favourite moment with a box of LEGO comes just after I’ve finished the car. I pull off a wheel, hold it against the side of the cabin and think: *That’s a perfectly good window.*

Try it. Take the car apart. Make something that can fly.

<div data-experiment="kit"></div>

What delights me is how little I need to know about cars to do this. I need to notice something about a wheel that has nothing to do with driving. It’s round. It has a hole in the middle. It fits right here.

I get the same little jolt from hearing a computer say something new in a familiar voice. If I record myself telling one story, a system can learn enough about how I sound to read a different one. Where’s the wheel in that trick?

## Take a voice apart

Play the top left recording. Go across to change the speaker, then down to change the sentence. See if you can follow one voice through two completely different sets of sounds.

<div data-experiment="swap"></div>

To **recognize speech**, I want the same words back no matter which voice says them. To **model a voice**, I want some of the same qualities back even when every word changes. One task tries to look past a difference the other is trying hard to keep.

How does a machine find that pattern? Give it [many recordings paired with transcripts](https://arxiv.org/abs/2212.04356). A hundred people say “keys” at different pitches and speeds. Every time, predicting *keys* helps. Relying on one person’s pitch keeps letting it down. With enough varied examples, it can learn which combinations of sounds tend to go with which writing.

That’s my first useful piece: a pattern that survives a change. We can learn something about what people mean from the maths of moving air, without first building an entire human brain. And we can still get every word right and miss the point.

Try this one yourself:

*I didn’t say she stole the keys.*

Read that out loud as if someone had accused **you** of starting a rumour. Now read it as if you’d lent her the keys yourself and you’re annoyed that anyone would call it **stealing**.

<div data-experiment="stress"></div>

For the two Jane readings, I gave the same speech generator a longer script twice. The second time I added [directions for pace and emotion](https://docs.mistral.ai/studio/audio/text-to-speech/emotion-tags), including a request to slow down on “I” and “keys” in the explanation. The files ran 9.6 and 11.6 seconds. I sent both back through Voxtral’s automatic transcription. One result put a full stop after “Put the weight on”. Ignore punctuation and the words matched all the way through.

## Where did two seconds go?

Those two seconds are real enough to make you late for a cue. They take up no space at all in a list of words.

That’s what I mean by a **representation**: a way of carrying something forward. Air moves, a microphone produces a signal, a file holds numbers, a transcript holds words. At each handoff I can ask a surprisingly sharp question:

**Could two different originals have left me exactly this same thing?**

If so, even a perfect reader of what I kept can’t always tell which original I had. Try it on the sentence above. You know every word. Who started the rumour?

## How much sound does a word need?

A microphone doesn’t have a little dial marked *accusation*. A digital recorder measures its signal at regular intervals. Plot those numbers in order and you get the jagged line of a waveform. It’s a good place to look for a pause. It’s a lousy place to look for a hiss.

For that I want a [spectrogram](https://praat.org/manual/Intro_3_1__Viewing_a_spectrogram.html). Imagine listening through a row of piano strings, each responding to a different frequency. Every instant, mark how strongly each responds. Stack the high notes above the low ones and let time run to the right.

Play the original. Before you try the lowest setting, predict which will go first: the rhythm or the difference between consonants.

<div data-experiment="sound"></div>

At 600 Hz the clip still has almost two thirds of its signal energy. That says remarkably little about whether you’d trust it to settle a dispute. A quiet scrap of hiss can do a lot of work.

There’s a distinction here I used to blur. **Changing form doesn’t have to lose anything.** A full Fourier transform can trade samples for a list of waves with their strengths and timing, then take you back, up to rounding. The picture above shows strengths in short windows. The filter goes further: it actually throws away the high frequencies. Switching back works because the page kept the original.

## A key with two originals

A photo of the missing key could be stored as a grid of numbers for red, green and blue. For a tracing I can get by with much less. Here’s a drawing with just two values per pixel, ink or paper. Next to it is a record of where neighbouring values disagree.

<div data-experiment="pixels"></div>

The same tracing fits a dark key on pale paper and a pale key on a dark table. Suppose I hand it to an illustrator who knows my desk is dark. She draws the pale key, and she’s right. Where did the extra information come from?

From knowing my desk. You can get a better answer by bringing in experience. You can’t credit the tracing for it.

## What kind of keys?

Now something stranger. Throw away the picture and keep just the word *keys*. You’ve lost the shape. Put *piano* in front of it and suddenly you can make a decent guess about the shape again. You might even guess which colours to use.

Here’s a tiny machine for making that kind of bet. I wrote six three-word examples. It counts which ending follows a matching phrase. Try both phrases, then untick the box and try them again.

<div data-experiment="context"></div>

With the extra word, *stuck* wins after *piano keys*. Without it, the more common *jingled* wins even when you’ve selected the piano. The machine has the evidence somewhere in its six rows. I’ve made it unable to use that evidence when answering.

That pair of counts is a **vector**: an ordered list of numbers. I chose what each position means so you can check the arithmetic. This is a counting game, not a peek inside a chatbot.

A language model cuts text into **tokens**, pieces that might be a word, part of one, or punctuation. A [reversible tokenizer](https://github.com/openai/tiktoken) can turn text into numbered pieces and back. The number is a label, like a locker number. Nobody expects locker 82 to contain an object slightly heavier than locker 81.

The useful part comes next. The model looks up a starting vector for each token. In a [Transformer](https://arxiv.org/abs/1706.03762), attention lets one position gather information from other positions. Layers of calculations revise the vectors. So the same token for *keys* can end up in [different states in different sentences](https://aclanthology.org/D19-1006/). Unlike my two counters, the coordinates generally don’t come with handy names.

During training, a next-token model repeatedly makes a prediction, measures how much probability it gave the actual next piece, and adjusts its internal weights to do better. Those weights change slowly across examples. The state representing *keys* changes right now, as you change the sentence. You don’t have to retrain the model to tell it you own a piano.

## Rebuilding isn’t rewinding

There’s a lovely cheat in my toy car. I decided in advance that one part would be a round ring. I wrote down exactly where it should go on the plane. If you ask my little kit for a boat, you’re out of luck.

A trained model can learn both **what’s useful to carry forward** and **how to put it to work in a new setting**. The useful pattern might be spread over hundreds of numbers. You won’t necessarily find a single brick labelled “Jane”, let alone a drawer of recorded syllables to cut and paste.

- **Voice.** In [one demonstrated approach](https://arxiv.org/abs/1806.04558), a recording becomes a vector carrying clues about the speaker. A synthesizer uses that vector and new text to predict a sound pattern, and another model makes the waveform. With permission, that can give someone a familiar-sounding reading of words they never recorded. Resemblance alone can’t establish that they said them. The Jane readings here use a stock voice.
- **Images.** In [latent diffusion](https://arxiv.org/abs/2112.10752), a model learns to remove noise in a compact representation of an image. Starting with noise and steering those steps with text can produce a new picture. Ask for a brass key on my desk and it has to supply a great many details I never specified, including the cuts in the key.
- **Code.** A [next-token generator](https://arxiv.org/abs/2005.14165) can write a function a piece at a time. Each choice becomes part of the context for the next one. A name introduced on line one can be used on line ten. Patterns learned from many programs can fit together in a combination specific to your problem. That’s why [running tests](https://arxiv.org/abs/2107.03374) tells you something that reading a confident explanation doesn’t.

For instance, ask for a reminder when a borrowed key is overdue. The model might combine a calendar rule with a checkout list. Give it one more fact — the library is shut on Sundays — and it might propose counting **open days** instead of calendar days. That’s a useful new idea for this little system. Whether anyone has thought of it before is a different question. And I’d still try a Saturday loan due back on a holiday Monday.

A reconstruction aims at a particular original. Generation can aim at *any* result that fits. A single system can do both in one pass: restore the outline of my key faithfully and invent the teeth. I’d frame that picture. I wouldn’t take it to a locksmith.

## So is everything numbers?

I’m tempted by that idea every time I see a voice turn into a picture. But I can put the same pause in a file as 22,050 samples at one recording rate or 48,000 at another. What stays the same is the second I have to wait.

There’s a serious [hypothesis that physical reality itself is a mathematical structure](https://arxiv.org/abs/0704.0646). These experiments don’t settle it. What they show me is more modest and more useful: I can pick a form that makes one relationship easy to work with. A spectrogram makes a hiss visible. A transcript makes a phrase searchable. Neither one tells me who to believe.

## Build a second thing

Here’s the part I can borrow without any software. Suppose I have this voice note:

> When you get here at eight, use the side door by the pharmacy. It’s the only one with a light. Buzz 32 and I’ll come down. Call Sam if I’m not there.

I could transcribe it and stop. Or I could turn it into two different things:

- For a friend arriving at night, a lock-screen message: “Lit door by pharmacy. Buzz 32. No answer? Call Sam.”
- For a neighbour letting people in all week, a reusable sentence: “Meet [visitor] at [entrance] at [time]. Buzz [number]. If nobody answers, call [backup].”

Same note. One version keeps the particulars. The other keeps the **relationships** and makes room for new particulars. Tomorrow I can fill it in for a different person. That blank space is my window.

Before I hand either version to somebody else, I’d run one test.

## The two-originals test

Here’s a handoff you could get in a family chat:

> The spare key is with Sam.

1. **Name the decision.** Can I let the plumber in at nine tomorrow without going over there myself?
2. **Invent two originals that fit.** Sam lives upstairs and works from home. Or Sam has the key in a coat pocket on a flight to Calgary. Same message. Opposite plans.
3. **Keep the smallest detail that changes the decision.** Ask: “Can Sam meet the plumber at the door at nine?” Record the answer and who confirmed it. If nobody knows, leave the visit unconfirmed.

I could have asked for a longer summary and got three paragraphs about why the lock was changed. One extra bit of information about tomorrow morning would have been worth more.

Take something you made this week — a recipe, a good email, a plan that worked. What could you swap out and still have something useful? What must you keep for it to work?

I’d start with the wheel.
