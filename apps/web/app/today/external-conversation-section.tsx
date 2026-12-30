import type { ConversationTopic, LearningTarget, TranscriptTurn } from "@english-coach/contracts";
import { useState } from "react";
import { CopyRequest } from "./copy-request";
import { buildConversationPrompt, parsePastedConversation } from "./external-conversation";

interface ExternalConversationSectionProps {
  topic: ConversationTopic;
  recallTargets: readonly LearningTarget[];
  onSave: (turns: readonly TranscriptTurn[]) => void;
}

export function ExternalConversationSection({
  topic,
  recallTargets,
  onSave,
}: ExternalConversationSectionProps) {
  const [pasted, setPasted] = useState("");
  const [preview, setPreview] = useState<readonly TranscriptTurn[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const check = () => {
    try {
      setPreview(parsePastedConversation(pasted));
      setError(null);
    } catch (parseError) {
      setPreview(null);
      setError(parseError instanceof Error ? parseError.message : "This text could not be read.");
    }
  };

  const save = () => {
    if (preview) {
      onSave(preview);
      setPasted("");
      setPreview(null);
    }
  };

  return (
    <section
      className="exchange-section external-conversation"
      aria-labelledby="external-conversation-heading"
    >
      <h2 id="external-conversation-heading">Talk in another AI chat</h2>
      <p>
        Copy the request into any AI chat you use, in voice mode if it has one. When you are done,
        say “finish the conversation” and paste the transcript here.
      </p>
      <CopyRequest
        label="Copy conversation request"
        text={buildConversationPrompt(topic, recallTargets)}
      />

      <label htmlFor="pasted-conversation">Conversation transcript</label>
      <textarea
        id="pasted-conversation"
        value={pasted}
        onChange={(event) => {
          setPasted(event.target.value);
          setPreview(null);
          setError(null);
        }}
      />
      <button
        className="secondary-action"
        type="button"
        disabled={!pasted.trim()}
        onClick={check}
      >
        Check transcript
      </button>
      <div aria-live="polite">
        {error ? <p>{error}</p> : null}
        {preview ? (
          <p>
            Check that the lines marked “You” are really your words. AI chats sometimes correct
            them. Edit the text above if something is wrong.
          </p>
        ) : null}
      </div>
      {preview ? (
        <>
          <ol className="transcript-turns" aria-label="Transcript preview">
            {preview.map((turn, index) => (
              <li data-speaker={turn.speaker} key={index}>
                <span>{turn.speaker === "learner" ? "You" : "Partner"}</span>
                <p>{turn.text}</p>
              </li>
            ))}
          </ol>
          <button className="secondary-action" type="button" onClick={save}>
            Save conversation
          </button>
        </>
      ) : null}
    </section>
  );
}
