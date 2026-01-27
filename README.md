# Deception as Delay

A behavioral experiment in human hesitation.

This project explores a simple idea.

Before someone lies, they hesitate.

Not in words.
Not in facial expressions.
But in small patterns of delay and movement that happen between knowing what is true and choosing what to say.

This system attempts to measure that hesitation.

It does not read text.
It does not listen to speech.
It does not use a camera.

It only looks at how a person behaves while making a choice.

---

## What this is

This is not a forensic lie detector.

It is a conflict detector.

It tries to model the difference between an answer that comes from certainty and an answer that comes from internal conflict.

That difference often appears as hesitation.

---

## How it works

Each session starts with a short calibration phase.

The user answers some questions honestly and answers some questions while intentionally lying.

From this, the system learns the user's baseline patterns for decision making.

It measures things like:

• how long someone waits before clicking
• how much the cursor moves
• how often it switches between options
• how stable or jittery that motion is

Using these signals, the system trains a small per user model that estimates whether a response reflects confidence or conflict.

The result is shown as:

• a probability
• a confidence level
• a list of which signals mattered most

A visual replay of the cursor movement is also shown so the behavior that caused the score is visible.

---

## What is measured

No text is analyzed.
No biometrics are used.
No data leaves the browser.

Only these signals are used:

• decision time after the question becomes answerable
• cursor path length
• cursor jitter
• hover switching between options
• input method such as mouse or keyboard

All computation happens locally.

---

## Why this exists

People believe they control what they reveal.

But even when words are controlled, behavior still leaks.

This project is an attempt to make that leakage visible.

---

## Running it

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

Use Demo Mode on the home screen for repeatable runs.

---

## A note on interpretation

This system does not decide what is true.

It shows how conflicted a response appears to be.

Sometimes conflict means deception.
Sometimes it means uncertainty, fear, or doubt.

The goal is not to judge.
The goal is to reveal.
