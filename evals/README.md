# Evals

Test cases for the 3deck skill, in the layout `claude plugin eval` reads. They live outside `skills/3deck/` so an installed skill stays small.

Each case runs the whole wizard without stopping for confirmation and ends with a built deck and a verify report. Run them with a smaller model too: the skill should produce a good result even when the model is weak.

```bash
cd skills/3deck && claude plugin eval ../../evals --scaffold --allow-tools Write,Edit,Bash
```
