import type { ImportReviewResponse, LearningTarget, TranscriptTurn } from "@english-coach/contracts";
import { useState } from "react";
import { buildReviewPrompt, importReview, type ReviewAccess } from "./conversation-review";
import { CopyRequest } from "./copy-request";

interface ConversationReviewSectionProps {
  access: ReviewAccess;
  topicTitle: string | null;
  turns: readonly TranscriptTurn[];
  targets: readonly LearningTarget[];
  onReviewed: (review: ImportReviewResponse) => void;
}

type ReviewState =
  | { status: "waiting" }
  | { status: "saving" }
  | { status: "ready"; count: number; skippedCount: number }
  | { status: "error"; message: string };

export function ConversationReviewSection({
  access,
  topicTitle,
  turns,
  targets,
  onReviewed,
}: ConversationReviewSectionProps) {
  const [review, setReview] = useState<ReviewState>({ status: "waiting" });
  const [answer, setAnswer] = useState("");
  const prompt = buildReviewPrompt(topicTitle, turns, targets);

  const saveAnswer = async () => {
    setReview({ status: "saving" });
    try {
      const imported = await importReview(access, answer, targets);
      onReviewed(imported);
      setAnswer("");
      setReview({
        status: "ready",
        count: imported.observations.length,
        skippedCount: imported.skippedCount,
      });
    } catch (error) {
      setReview({
        status: "error",
        message: error instanceof Error ? error.message : "The answer could not be saved.",
      });
    }
  };

  return (
    <section className="exchange-section" aria-labelledby="review-heading">
      <h3 id="review-heading">Review with an AI chat</h3>
      <p>
        Copy the request, paste it into any AI chat you use, then bring the answer back here. The
        request contains this whole transcript, and English Coach sends it nowhere itself.
      </p>
      <CopyRequest label="Copy review request" text={prompt} />

      <label htmlFor="review-answer">
        {review.status === "ready" ? "Replace with another AI answer" : "AI answer"}
      </label>
      {review.status === "ready" ? (
        <p>A new answer replaces this review, its focus, and any practice saved for it.</p>
      ) : null}
      <textarea
        id="review-answer"
        value={answer}
        disabled={review.status === "saving"}
        onChange={(event) => setAnswer(event.target.value)}
      />
      <button
        className="secondary-action"
        type="button"
        disabled={review.status === "saving" || !answer.trim()}
        onClick={() => void saveAnswer()}
      >
        Save answer
      </button>
      <div aria-live="polite">
        {review.status === "waiting" ? <p>Waiting for an AI answer.</p> : null}
        {review.status === "saving" ? <p>Saving the answer…</p> : null}
        {review.status === "error" ? <p>{review.message}</p> : null}
        {review.status === "ready" ? (
          <p>
            Review saved: {review.count} {review.count === 1 ? "observation" : "observations"} from
            this conversation.
            {review.skippedCount > 0
              ? ` ${review.skippedCount} left out because they did not match the transcript.`
              : ""}
          </p>
        ) : null}
      </div>
    </section>
  );
}
