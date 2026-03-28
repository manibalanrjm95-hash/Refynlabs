# Talent Benchmarking — Instructions

## Benchmark Data Sources
1. Enterprise's own historical hire data (Firestore → BigQuery)
2. Industry benchmark data (aggregate anonymized data across all RefynLabs enterprises)
3. Role-specific norms (built from 100+ completed interviews per role type)

## Benchmark Score Calculation
```typescript
interface BenchmarkComparison {
  candidateScore: number;
  roleAverage: number;           // Average for this role across all enterprises
  enterpriseAverage: number;     // This enterprise's historical average for role
  topQuartileThreshold: number;  // 75th percentile for this role
  percentileRank: number;        // Candidate's rank within full role benchmark
  marketSignal: 'above_market' | 'at_market' | 'below_market';
}
```

## Benchmark Thresholds by Role Type
| Role Family | At Market | Above Market |
|-------------|-----------|-------------|
| Engineering | 65-75 | >75 |
| Product | 60-72 | >72 |
| Sales | 58-70 | >70 |
| Leadership | 70-80 | >80 |

## Data Privacy
Benchmark data is always aggregate and anonymized.
No individual candidate data from other enterprises is ever exposed.
Benchmarks are computed by Analytics Service on BigQuery — never in frontend.
