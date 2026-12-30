import type { ImportReviewResponse, LearningTarget } from "@english-coach/contracts";
import { useState } from "react";
import { CoachingPrioritiesSection } from "./coaching-priorities-section";
import { ConversationPracticeSection } from "./conversation-practice-section";
import { ConversationReviewSection } from "./conversation-review-section";
import { ObservationNote } from "./observation-note";
import type { FinishedConversation } from "./use-realtime-session";

const MAX_REVIEW_TARGETS = 10;

interface ConversationTranscriptPanelProps {
  conversation: FinishedConversation;
  topicTitle: string | null;
  /** Targets known when the conversation ended. */
  targets: readonly LearningTarget[];
  onRetrySave: () => void;
  onEvidenceChanged: () => void;
}

export function ConversationTranscriptPanel({
  conversation,
  topicTitle,
  targets,
  onRetrySave,
  onEvidenceChanged,
}: ConversationTranscriptPanelProps) {
  const [review, setReview] = useState<ImportReviewResponse | null>(null);
  // Fixed for this conversation, because the copied request refers to targets by number.
  const [reviewTargets] = useState(() => targets.slice(0, MAX_REVIEW_TARGETS));
  // Shown with their priority instead. A dismissed priority gives its observations back.
  const prioritized = new Set(
    review?.priorities.flatMap((priority) => (priority.dismissed ? [] : priority.observations)),
  );
  // A repeated priority already shows that this target needs work.
  const repeatedTargets = new Set(
    review?.priorities.flatMap((priority) => (priority.dismissed ? [] : priority.repeatedTargetId)),
  );
  const targetUses = review?.targetUses.filter(({ targetId }) => !repeatedTargets.has(targetId)) ?? [];
  const otherObservations = review?.observations.filter((_, index) => !prioritized.has(index)) ?? [];

  const changeDismissed = (priorityId: string, dismissed: boolean) => {
    setReview(
      (current) =>
        current && {
          ...current,
          priorities: current.priorities.map((priority) =>
            priority.id === priorityId ? { ...priority, dismissed } : priority,
          ),
        },
    );
    onEvidenceChanged();
  };

  return (
    <section className="transcript-panel" aria-labelledby="transcript-heading">
      <p className="category-label">Your conversation</p>
      <h2 id="transcript-heading">{topicTitle ?? "Transcript"}</h2>
      <div className="transcript-save" aria-live="polite">
        {conversation.saveStatus === "saving" ? <p>Saving transcript…</p> : null}
        {conversation.saveStatus === "saved" ? <p>Transcript saved.</p> : null}
        {conversation.saveStatus === "not_needed" ? (
          <p>We did not hear you speak, so this conversation was not saved.</p>
        ) : null}
        {conversation.saveStatus === "failed" ? (
          <>
            <p>The transcript could not be saved. It will be lost if you leave this page.</p>
            <button className="secondary-action" type="button" onClick={onRetrySave}>
              Try saving again
            </button>
          </>
        ) : null}
      </div>
      {conversation.reviewAccess && review ? (
        <CoachingPrioritiesSection
          // IDs are new for every review, so an old error does not stay on a newer one.
          key={review.priorities[0]?.id}
          access={conversation.reviewAccess}
          review={review}
          onDismissedChange={changeDismissed}
        />
      ) : null}
      {targetUses.length > 0 ? (
        <section className="target-uses" aria-labelledby="target-uses-heading">
          <h3 id="target-uses-heading">From earlier conversations</h3>
          {targetUses.map((use) => (
            <div className="turn-observation" key={use.targetId}>
              <strong>
                {reviewTargets.find(({ id }) => id === use.targetId)?.focus} ·{" "}
                {use.result === "used" ? "You used it" : "Missed chance"}
              </strong>
              <q>{use.quote}</q>
              <p>{use.note}</p>
            </div>
          ))}
        </section>
      ) : null}
      {conversation.reviewAccess && review?.priorities.some(({ dismissed }) => !dismissed) ? (
        <ConversationPracticeSection
          key={`practice-${review.priorities[0]?.id}`}
          access={conversation.reviewAccess}
          review={review}
          onPracticed={onEvidenceChanged}
        />
      ) : null}
      {conversation.reviewAccess ? (
        <ConversationReviewSection
          access={conversation.reviewAccess}
          topicTitle={topicTitle}
          turns={conversation.turns}
          targets={reviewTargets}
          onReviewed={(imported) => {
            setReview(imported);
            onEvidenceChanged();
          }}
        />
      ) : null}
      {otherObservations.length > 0 ? (
        <h3 className="other-observations-heading">Your words and other observations</h3>
      ) : null}
      <ol className="transcript-turns">
        {conversation.turns.map((turn, index) => (
          <li data-speaker={turn.speaker} key={index}>
            <span>{turn.speaker === "learner" ? "You" : "Partner"}</span>
            <p>{turn.text}</p>
            {otherObservations
              .filter((observation) => observation.turn === index)
              .map((observation, observationIndex) => (
                <ObservationNote key={observationIndex} observation={observation} />
              ))}
          </li>
        ))}
      </ol>
    </section>
  );
}
