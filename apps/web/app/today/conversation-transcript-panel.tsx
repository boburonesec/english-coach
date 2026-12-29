import type { FinishedConversation } from "./use-realtime-session";

interface ConversationTranscriptPanelProps {
  conversation: FinishedConversation;
  topicTitle: string | null;
  onRetrySave: () => void;
}

export function ConversationTranscriptPanel({
  conversation,
  topicTitle,
  onRetrySave,
}: ConversationTranscriptPanelProps) {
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
      <ol className="transcript-turns">
        {conversation.turns.map((turn, index) => (
          <li data-speaker={turn.speaker} key={index}>
            <span>{turn.speaker === "learner" ? "You" : "Partner"}</span>
            <p>{turn.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
