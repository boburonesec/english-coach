import type { LearningTarget, TargetStatus } from "@english-coach/contracts";
import { useState } from "react";
import { setTargetRetired } from "./learner-targets";

const STATUS_LABELS: Record<TargetStatus, string> = {
  primary_focus: "Working on it",
  strengthening: "Getting stronger",
  stable: "Works reliably",
  maintenance: "Worked reliably, time to use it again",
};

function describeEvidence({ neededCount, usedCount }: LearningTarget): string {
  const count = (value: number) => `${value} ${value === 1 ? "conversation" : "conversations"}`;
  return [
    neededCount > 0 ? `needed work in ${count(neededCount)}` : "",
    usedCount > 0 ? `used well in ${count(usedCount)}` : "",
  ]
    .filter(Boolean)
    .join(", ");
}

interface LearningTargetsSectionProps {
  targets: readonly LearningTarget[];
  onChanged: () => void;
}

export function LearningTargetsSection({ targets, onChanged }: LearningTargetsSectionProps) {
  const [removed, setRemoved] = useState<LearningTarget | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const setRetired = async (target: LearningTarget, retired: boolean) => {
    if (isSaving) {
      return;
    }
    setIsSaving(true);
    setError(null);
    try {
      await setTargetRetired(target.id, retired);
      setRemoved(retired ? target : null);
      onChanged();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Your choice could not be saved.");
    } finally {
      setIsSaving(false);
    }
  };

  const recalled = targets.filter(({ recall }) => recall);
  const others = targets.filter(({ recall }) => !recall);
  const list = (items: readonly LearningTarget[]) => (
    <ul>
      {items.map((target) => (
        <li key={target.id}>
          <div>
            <strong>{target.focus}</strong>
            <span>
              {STATUS_LABELS[target.status]}: {describeEvidence(target)}
            </span>
          </div>
          <button
            type="button"
            aria-label={`Remove: ${target.focus}`}
            aria-disabled={isSaving}
            onClick={() => void setRetired(target, true)}
          >
            Remove
          </button>
        </li>
      ))}
    </ul>
  );

  if (targets.length === 0 && !removed) {
    return null;
  }
  return (
    <section className="learning-targets" aria-labelledby="learning-targets-heading">
      <h2 id="learning-targets-heading">Bring back from earlier conversations</h2>
      {recalled.length > 0 ? (
        <>
          <p>Try to use these today, in any topic. They can change as you talk more.</p>
          {list(recalled)}
        </>
      ) : (
        <p>Nothing to bring back right now. Just enjoy the conversation.</p>
      )}
      {others.length > 0 ? (
        <details>
          <summary>Other learning points ({others.length})</summary>
          {list(others)}
        </details>
      ) : null}
      <div aria-live="polite">
        {error ? <p>{error}</p> : null}
        {removed ? (
          <p>
            Removed “{removed.focus}”.{" "}
            <button type="button" onClick={() => void setRetired(removed, false)}>
              Undo
            </button>
          </p>
        ) : null}
      </div>
    </section>
  );
}
