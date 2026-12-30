import type { ImportPracticeResponse, ImportReviewResponse } from "@english-coach/contracts";
import { useState } from "react";
import { buildPracticePrompt, importPractice } from "./conversation-practice";
import type { ReviewAccess } from "./conversation-review";
import { CopyRequest } from "./copy-request";

interface ConversationPracticeSectionProps {
  access: ReviewAccess;
  review: ImportReviewResponse;
  onPracticed: () => void;
}

export function ConversationPracticeSection({
  access,
  review,
  onPracticed,
}: ConversationPracticeSectionProps) {
  const [practice, setPractice] = useState<ImportPracticeResponse | null>(null);
  const [answer, setAnswer] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const saveAnswer = async () => {
    setIsSaving(true);
    setError(null);
    try {
      setPractice(await importPractice(access, answer, review.priorities));
      setAnswer("");
      onPracticed();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "The practice could not be saved.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section className="exchange-section" aria-labelledby="practice-heading">
      <h3 id="practice-heading">Practice your focus</h3>
      <p>
        Copy the request into an AI chat, in voice mode if it has one, and answer in your own words.
        At the end, say “finish the practice” and paste the result here.
      </p>
      <CopyRequest
        label="Copy practice request"
        text={buildPracticePrompt(review.priorities, review.observations)}
      />
      <label htmlFor="practice-answer">
        {practice ? "Replace with another practice result" : "Practice result"}
      </label>
      <textarea
        id="practice-answer"
        value={answer}
        disabled={isSaving}
        onChange={(event) => setAnswer(event.target.value)}
      />
      <button
        className="secondary-action"
        type="button"
        disabled={isSaving || !answer.trim()}
        onClick={() => void saveAnswer()}
      >
        Save practice
      </button>
      <div aria-live="polite">
        {isSaving ? <p>Saving the practice…</p> : null}
        {error ? <p>{error}</p> : null}
        {practice && !error && !isSaving ? (
          <p>
            Practice saved: {practice.attempts.filter(({ result }) => result === "used").length} of{" "}
            {practice.attempts.length} answers used the point.
            {practice.skippedCount > 0
              ? ` ${practice.skippedCount} left out because they were incomplete or belong to no current priority.`
              : ""}{" "}
            The real test is using it in your next conversation.
          </p>
        ) : null}
      </div>
      {practice ? (
        <ul className="practice-attempts">
          {practice.attempts.map((attempt, index) => (
            <li className="turn-observation" key={index}>
              <strong>
                {review.priorities.find(({ id }) => id === attempt.priorityId)?.focus} ·{" "}
                {attempt.result === "used" ? "Used it" : "Not yet"}
              </strong>
              <p>{attempt.situation}</p>
              <q>{attempt.answer}</q>
              <p>{attempt.note}</p>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
