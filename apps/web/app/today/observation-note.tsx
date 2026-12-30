import type { ReviewObservation } from "@english-coach/contracts";

const CATEGORY_LABELS: Record<ReviewObservation["category"], string> = {
  clarity: "Clarity",
  structure: "Structure",
  language: "Language",
  participation: "Participation",
};

const KIND_LABELS = { strength: "Worked well", improvement: "Could improve" };

export function ObservationNote({ observation }: { observation: ReviewObservation }) {
  return (
    <div className="turn-observation" data-kind={observation.kind ?? undefined}>
      <strong>
        {CATEGORY_LABELS[observation.category]}
        {observation.kind ? ` · ${KIND_LABELS[observation.kind]}` : ""}
      </strong>
      <q>{observation.quote}</q>
      <p>{observation.note}</p>
    </div>
  );
}
