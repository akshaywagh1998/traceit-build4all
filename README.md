# TraceIt — see your code think, one step at a time

A single-file, offline tool that runs a small pseudocode language and lets a beginner walk through it one step at a time: what every variable holds, which line is running, what has been printed.

Built for BUILD 4 ALL (CS4ALL), December 2026. Live version: see the Pally page link in the submission.

## The problem

Beginners debug by staring at the final output. When a loop gives the wrong answer they have no way to see *where* it went wrong, and a teacher with forty students cannot walk each one through their program line by line. Debuggers exist, but they assume a real programming language, an installed editor, and a laptop that a school lab often does not have.

## What TraceIt does

- Type pseudocode (Python-like: `if`, `while`, `for i in range(...)`, lists, `print`).
- Press **Run and trace**: the whole program is parsed before anything runs, so a beginner gets one plain-English error instead of a stack trace.
- Move with the slider or the step buttons through every action: the variable table (changed values highlighted), the line being executed, a sentence in plain English or Hindi saying what just happened, and the output so far.
- Loop guards: a runaway `while` stops at 1,200 steps with a message saying a loop may never end, rather than freezing the page.

## Why it is built this way

- **One HTML file, no build step, no dependencies, no network.** It opens from a USB stick, a shared folder, or a phone, and keeps working when the internet does not. Total size is about 30 KB, smaller than a single photo.
- **No account, no data collection, no server.** A student's code stays in the browser's own storage on their device.
- **Bilingual interface** (English and Hindi) because the learners this is aimed at are often taught in a language the tools are not written in.
- **Honest limits**: it is a teaching subset, not Python. It says so, and its errors are written for a beginner ("Position 5 is outside the list (it has positions 0 to 1)").

## Run it

Open `index.html` in any modern browser. That is the whole install.

## Language supported

```
x = 5                  # assignment
y = x * 2 + 1          # arithmetic: + - * / // %  and parentheses
name = "asha"          # text in quotes
arr = [3, 1, 2]        # lists
arr[0] = 9             # list assignment
print(len(arr))        # print, len()
if x > 3:              # comparisons: == != < > <= >=
    print("big")       # and / or / not
else:
    print("small")
while x > 0:           # loops
    x = x - 1
for i in range(1, 6):  # range(start, stop) or range(stop)
    print(i)           # four-space indentation for blocks
```

## Verified behaviour

The interpreter is tested on the bundled samples: bubble sort of `[5, 2, 9, 1]` produces 36 steps and `[1, 2, 5, 9]`; the Fibonacci sample prints the first eight terms; a runaway `while` stops with the step-guard message; an out-of-range list read returns a beginner-readable error.

## Files

- `index.html` — the whole app (interpreter inlined)
- `engine.js` — the interpreter alone, usable in Node for tests
- `DEMO.md` — the three-minute demo script for the submission video
- `SUBMISSION.md` — the Devpost write-up
