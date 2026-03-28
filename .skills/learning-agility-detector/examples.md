# Learning Agility Detector — Examples

## Example 1: High Learning Agility (Genuine)
"I joined as a backend engineer but the company needed someone to own analytics.
I'd never done data engineering before. I spent 3 weekends reading about dbt and
BigQuery, built a proof of concept, got feedback from our data team lead (who was
skeptical at first), iterated, and shipped a working pipeline in 6 weeks. I still
wouldn't call myself a data engineer, but I can now hold my own in those conversations
and I understand where I'm still weak — mostly in statistical modeling."

```json
{
  "overall": 87,
  "components": {
    "changeAgility": 90,
    "resultsAgility": 85,
    "selfAwareness": 88,
    "peopleAgility": 80,
    "mentalAgility": 82
  },
  "genuine": true,
  "evidenceCount": 4,
  "growthMindset": "strong"
}
```

## Example 2: Performed Learning (Low Genuine Score)
"I'm a very fast learner. I pick things up quickly and I always try to grow and
improve. I love getting feedback and using it to become better. Learning is something
I genuinely enjoy."

```json
{
  "overall": 22,
  "genuine": false,
  "evidenceCount": 0,
  "growthMindset": "unclear"
}
```
Note: Zero behavioral evidence. All claims, no demonstrations.

## Example 3: Fixed Mindset Detection
Pattern across multiple answers:
- Attributes all successes to skill, all failures to circumstances
- Never describes changing an approach based on feedback
- "I've always been good at [X]" framing

→ growthMindset: 'fixed'
→ Flag for psychometric-analysis cross-reference
