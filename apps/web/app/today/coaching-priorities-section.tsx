import type { CoachingPriority, ImportReviewResponse } from "@english-coach/contracts";
import { useState } from "react";
import { setPriorityDismissed, type ReviewAccess } from "./conversation-review";
import { ObservationNote } from "./observation-note";

interface CoachingPrioritiesSectionProps {
  access: ReviewAccess;
  review: ImportReviewResponse;
  onDismissedChange: (priorityId: string, dismissed: boolean) => void;
}

export function CoachingPrioritiesSection({
  access,
  review,
  onDismissedChange,
}: CoachingPrioritiesSectionProps) {
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { priorities, skippedPriorityCount } = review;

  const toggle = async ({ id, dismissed }: CoachingPriority) => {
    if (isSaving) {
      return;
    }
    setIsSaving(true);
    setError(null);
    try {
      const saved = await setPriorityDismissed(access, id, !dismissed);
      onDismissedChange(id, saved.dismissed);
    } catch (toggleError) {
      setError(
        toggleError instanceof Error ? toggleError.message : "Your choice could not be saved.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section className="coaching-priorities" aria-labelledby="priorities-heading">
      <h3 id="priorities-heading">Focus for this conversation</h3>
      {priorities.length > 0 ? (
        <p>
          Chosen by the AI chat from this one conversation. It can be wrong, so dismiss anything
          that does not fit.
        </p>
      ) : (
        <p>
          This AI answer has no priority that is backed by something to improve. All observations
          are next to your words below.
        </p>
      )}
      {skippedPriorityCount > 0 ? (
        <p>
          {skippedPriorityCount} suggested{" "}
          {skippedPriorityCount === 1 ? "priority was" : "priorities were"} left out: incomplete,
          not backed by a saved observation, or more than three.
        </p>
      ) : null}
      {priorities.length > 0 ? (
        <ol>
          {priorities.map((priority) => (
            <li data-dismissed={priority.dismissed} key={priority.id}>
              <h4>{priority.focus}</h4>
              {priority.dismissed ? (
                <p>Dismissed.</p>
              ) : (
                <>
                  <p>{priority.reason}</p>
                  {priority.repeatedTargetId ? (
                    <p>This also came up in an earlier conversation.</p>
                  ) : null}
                  {priority.observations.map((index) => (
                    <ObservationNote key={index} observation={review.observations[index]!} />
                  ))}
                </>
              )}
              <button
                className="secondary-action"
                type="button"
                aria-label={`${priority.dismissed ? "Undo dismissing" : "Dismiss"}: ${priority.focus}`}
                // Unlike `disabled`, this keeps keyboard focus on the button.
                aria-disabled={isSaving}
                onClick={() => void toggle(priority)}
              >
                {priority.dismissed ? "Undo" : "Dismiss, this is wrong"}
              </button>
            </li>
          ))}
        </ol>
      ) : null}
      <div aria-live="polite">
        {error ? <p>{error}</p> : null}
        {priorities.length > 0 && priorities.every((priority) => priority.dismissed) ? (
          <p>You dismissed every priority. You can save another AI answer below.</p>
        ) : null}
      </div>
    </section>
  );
}
