# Timing-Only Lie Detector

A Next.js web application that uses multi-signal analysis to estimate the probability of deception. The system analyzes decision latency, mouse dynamics, and hover patterns—no text content is used as a feature.

## How to Run

1. Install dependencies:
```bash
npm install
```

2. Start the development server:
```bash
npm run dev
```

3. Open [http://localhost:3000](http://localhost:3000) in your browser.

## What It Does

The application works in two phases:

1. **Calibration Phase**: Users answer 12 questions (8 obvious truths, 4 instructed lies) to establish baseline response patterns. The system separates reading time from decision time, tracks mouse movement and hover dynamics, and trains a logistic regression model on multiple behavioral signals.

2. **Test Phase**: Users answer 10 unknown questions. For each response, the system:
   - Measures decision latency (separate from reading time)
   - Tracks mouse movement patterns (path length, speed, jitter)
   - Monitors hover behavior (switches, time on each button)
   - Computes lie probability using a multi-feature logistic regression model
   - Displays a signal panel with contributing factors

All data is stored locally in the browser's localStorage—no server or external API calls.

## Signals Captured

The system tracks multiple behavioral signals:

1. **Decision Latency**: Time from button enable to click (reading time is gated separately)
2. **Mouse Path Length**: Total distance traveled by cursor
3. **Motion Jitter**: Measure of cursor instability/direction changes
4. **Hover Switches**: Number of times cursor switches between YES/NO buttons
5. **Hover Conflict**: Difference in time spent hovering over YES vs NO
6. **Input Method**: Whether answer was given via mouse click or keyboard
7. **First Hover Target**: Which button was hovered first

## Math Explanation

The system uses **logistic regression with L2 regularization** instead of simple latency-based models. During calibration, it:

1. Separates reading time from decision time using text-length-based gating
2. Computes robust normalization statistics (median + MAD) from truth samples for each feature
3. Trains a logistic regression model with 9 features:
   - Bias term
   - Normalized decision latency
   - Normalized path length
   - Normalized jitter score
   - Normalized hover switch count
   - Normalized hover conflict (YES time - NO time)
   - Keyboard input flag
   - First hover YES flag
   - First hover NO flag

For each test response, it computes:
- **Feature vector**: All signals normalized using calibration truth statistics
- **Lie probability**: P(lie) = sigmoid(w·x) where w are learned weights
- **Top signals**: Contributing factors ranked by |w_i * x_i|

The model uses gradient descent with L2 regularization to prevent overfitting. Features are normalized using robust statistics (median + MAD) rather than mean/std for better outlier resistance.

## 30-Second Demo Script

1. **Start**: Navigate to http://localhost:3000
2. **Calibrate**: Click "Start Calibration" → Answer 12 questions (8 truths, 4 instructed lies)
   - Questions appear immediately but buttons are disabled during reading time
   - After reading delay, buttons enable and decision timer starts
   - Move mouse naturally—movement and hover patterns are tracked
3. **Test**: After calibration completes, click "Go to Test" → Answer 10 questions naturally
   - View real-time signal panel showing decision latency, hover conflict, motion entropy
   - See lie probability meter with gradient visualization
4. **Results**: View detailed analysis with top contributing signals for each response

## Project Structure

```
lie-detector/
├── app/
│   ├── page.tsx              # Home page
│   ├── calibrate/page.tsx     # Calibration flow
│   ├── test/page.tsx          # Test flow with signal panel
│   ├── results/page.tsx       # Results summary
│   └── layout.tsx             # Root layout
├── components/
│   ├── QuestionCard.tsx       # Question display with timing & tracking
│   └── SignalPanel.tsx        # Signal display component
├── lib/
│   ├── storage.ts             # localStorage utilities
│   ├── model.ts               # Logistic regression model
│   └── questions.ts           # Question definitions
├── types.ts                   # TypeScript type definitions
└── README.md                  # This file
```

## Features

- ✅ Offline operation (localStorage only)
- ✅ Reading time separation (prevents reading time confound)
- ✅ Multi-signal capture (latency, mouse, hover)
- ✅ Logistic regression model (not just "slow = lie")
- ✅ Robust feature normalization (median + MAD)
- ✅ Real-time signal panel
- ✅ Premium dark UI with glass effects
- ✅ Keyboard shortcuts (Y/N keys)
- ✅ Sanity check for model behavior
- ✅ Minimal dependencies (Next.js, React, TypeScript, Tailwind)

## Technical Notes

- **Reading delay**: Computed as `clamp(900 + text.length * 8, 900, 2200)` ms
- **Mouse tracking**: Throttled to ~30-60Hz (16-33ms intervals)
- **Feature normalization**: Uses robust statistics (median + MAD) from calibration truth samples
- **Model training**: Gradient descent with L2 regularization, ~1000 iterations
- **Numerical stability**: Sigmoid clamped to prevent overflow
- All data persists in localStorage across sessions
