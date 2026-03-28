# UX Product Designer — Examples

## Example 1: Candidate Score Card Component
```tsx
interface CandidateCardProps {
  name: string;
  role: string;
  score: number;
  recommendation: 'strong_hire' | 'hire' | 'maybe' | 'no_hire';
}

const RECOMMENDATION_STYLES = {
  strong_hire: { bg: 'bg-[var(--refyn-teal)]/20', text: 'text-[var(--refyn-teal)]', label: 'Strong Hire' },
  hire: { bg: 'bg-[var(--refyn-primary)]/20', text: 'text-[var(--refyn-primary)]', label: 'Hire' },
  maybe: { bg: 'bg-[var(--refyn-amber)]/20', text: 'text-[var(--refyn-amber)]', label: 'Maybe' },
  no_hire: { bg: 'bg-[var(--refyn-red)]/20', text: 'text-[var(--refyn-red)]', label: 'No Hire' },
};

export function CandidateCard({ name, role, score, recommendation }: CandidateCardProps) {
  const style = RECOMMENDATION_STYLES[recommendation];
  return (
    <div className="bg-[var(--glass-bg)] border border-[var(--glass-border)] rounded-xl p-5 hover:border-[var(--refyn-primary)]/30 transition-colors cursor-pointer">
      <div className="flex items-start justify-between mb-4">
        <div>
          <h3 className="font-['Syne'] font-bold text-[var(--refyn-text-primary)] text-lg">{name}</h3>
          <p className="font-['DM_Mono'] text-[var(--refyn-text-secondary)] text-sm">{role}</p>
        </div>
        <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${style.bg} ${style.text}`}>
          {style.label}
        </span>
      </div>
      <div className="flex items-center gap-3">
        <div className="flex-1 h-1.5 rounded-full bg-[var(--refyn-surface-2)]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#7B61FF] to-[#00D4AA] transition-all"
            style={{ width: `${score}%` }}
          />
        </div>
        <span className="font-['DM_Mono'] text-[var(--refyn-text-primary)] text-sm font-bold">{score}</span>
      </div>
    </div>
  );
}
```

## Example 2: Live Interview Canvas
```tsx
export function LiveInterviewCanvas({ sessionId, candidateName }: Props) {
  return (
    <div className="min-h-screen bg-[var(--refyn-bg)] flex flex-col items-center justify-center">
      {/* Waveform visualizer */}
      <div className="w-64 h-24 flex items-center justify-center gap-1 mb-8">
        {Array.from({ length: 32 }).map((_, i) => (
          <div
            key={i}
            className="w-1 bg-gradient-to-t from-[#7B61FF] to-[#00D4AA] rounded-full animate-pulse"
            style={{ height: `${Math.random() * 60 + 10}px`, animationDelay: `${i * 50}ms` }}
          />
        ))}
      </div>
      <p className="font-['Syne'] text-[var(--refyn-text-primary)] text-xl font-bold mb-2">
        {candidateName}
      </p>
      <p className="font-['DM_Mono'] text-[var(--refyn-text-secondary)] text-sm">
        Interview in progress...
      </p>
    </div>
  );
}
```
