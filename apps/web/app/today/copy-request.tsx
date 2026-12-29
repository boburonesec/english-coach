import { useState } from "react";

/** Copies text for another AI chat, and always lets the learner read or copy it by hand. */
export function CopyRequest({ label, text }: { label: string; text: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
  };

  return (
    <>
      <button className="secondary-action" type="button" onClick={() => void copy()}>
        {label}
      </button>
      <div aria-live="polite">
        {status === "copied" ? <p>Copied. Paste it into your AI chat.</p> : null}
        {status === "failed" ? (
          <p>Your browser blocked copying. Open the request below and copy it yourself.</p>
        ) : null}
      </div>
      <details>
        <summary>Show the request</summary>
        <textarea aria-label={label} readOnly value={text} />
      </details>
    </>
  );
}
