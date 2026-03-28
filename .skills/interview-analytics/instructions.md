# Interview Analytics — Instructions

## Data Source
All analytics query BigQuery via Analytics Service (Cloud Run).
Never query Firestore for analytics — always BigQuery.
Analytics Service subscribes to: candidate.scored, session events via Pub/Sub.

## Core Analytics Queries

### 1. Pipeline Velocity
```sql
SELECT
  r.role_title,
  COUNT(DISTINCT s.candidate_id) AS candidates_entered,
  COUNT(DISTINCT CASE WHEN s.status = 'completed' THEN s.candidate_id END) AS completed,
  COUNT(DISTINCT CASE WHEN e.recommendation IN ('hire','strong_hire') THEN e.candidate_id END) AS shortlisted,
  AVG(TIMESTAMP_DIFF(s.completed_at, s.created_at, MINUTE)) AS avg_interview_minutes
FROM sessions s
JOIN roles r ON s.role_id = r.role_id
LEFT JOIN evaluations e ON s.session_id = e.session_id
WHERE s.enterprise_id = @enterpriseId
  AND s.created_at >= TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL 30 DAY)
GROUP BY r.role_title
```

### 2. Skill Gap Heat Map
```sql
SELECT skill, COUNT(*) AS gap_count
FROM skill_signals
WHERE type = 'gap' AND enterprise_id = @enterpriseId
GROUP BY skill
ORDER BY gap_count DESC
LIMIT 20
```

### 3. Score Distribution (Bias Monitoring)
Cohort score distributions flagged if any demographic cluster scores > 15 points
below the cohort mean consistently across 3+ weeks.

## Dashboard Components (F41)
- Pipeline funnel (applied → screened → shortlisted → hired)
- Time-to-hire trend
- Skill gap heat map by department
- Interview completion rates
- Score distribution by role
- Weekly volume metrics
