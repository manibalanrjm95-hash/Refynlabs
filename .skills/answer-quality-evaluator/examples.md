# Answer Quality Evaluator — Examples

## Example 1: High Quality Answer
"When I joined, our deployment pipeline took 4 hours and blocked the whole team.
I audited each step, found that 70% of the time was spent on redundant integration tests.
I refactored the test suite to run in parallel using GitHub Actions matrix builds.
We went from 4 hours to 22 minutes in 6 weeks. The team shipped 3x more frequently afterward."

```
reasoning: 92    (clear problem → diagnosis → solution → result chain)
clarity: 88      (concrete, well-structured)
specificity: 95  (numbers: 4 hours → 22 min, 6 weeks, 3x frequency)
completeness: 90 (full narrative, includes impact)
relevance: 100   (directly answers the question)
composite: 91
```

## Example 2: Low Quality Answer
"I'm generally a problem solver. I just figure things out and get things done.
I think I'm quite good at dealing with challenges."

```
reasoning: 15    (no causal chain)
clarity: 40      (vague)
specificity: 5   (zero specifics)
completeness: 10 (no situation, task, action, or result)
relevance: 60    (tangentially related)
composite: 20
```
→ Triggers follow-up from conversation-intelligence
