# Emotional Intelligence Analyzer — Examples

## Example 1: Confidence Detection
High: "I led the migration, decided to use Firestore over Postgres because of the
read-heavy access pattern, and shipped it on time despite the team pushback."
→ confidence: 85, stress: 20, engagement: 80

Low: "I was sort of involved in the migration I think? We kind of worked on it together,
I'm not totally sure what my exact role was to be honest."
→ confidence: 20, stress: 45, engagement: 35

## Example 2: Stress Pattern in Session
Question 3: confidence: 75, stress: 30
Question 7 (system design, harder): confidence: 45, stress: 70
→ Sentiment arc shows stress spike at technical depth increase
→ Feed to adaptive-question-strategy: consider softer follow-up before next hard question

## Example 3: Engagement Signal
High: "Actually, I noticed on your website that you're expanding into APAC — how does
the interview product adapt for different hiring contexts there?"
→ engagement: 95 (candidate researched company, asks contextual question)

Low: "Uh yeah, I like the company. Seems cool." (when asked about RefynLabs)
→ engagement: 15
