import type {
  LearningTargetsResponse,
  UpdateTargetRequest,
  UpdateTargetResponse,
} from "@english-coach/contracts";
import { sendRequest } from "./api-request";
import { createAccessToken } from "./conversation-review";

const STORAGE_KEY = "english-coach-learner-key";
let memoryKey: string | null = null;

/**
 * The secret that connects this browser's conversations. There are no accounts, so clearing the
 * site's data starts a new learner. Without storage it lasts until the page is closed.
 */
export function getLearnerKey(): string {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored && /^[0-9a-f]{64}$/.test(stored)) {
      return stored;
    }
    memoryKey ??= createAccessToken();
    window.localStorage.setItem(STORAGE_KEY, memoryKey);
  } catch {
    memoryKey ??= createAccessToken();
  }
  return memoryKey;
}

export async function fetchTargets(): Promise<LearningTargetsResponse> {
  return (await sendRequest(
    "GET",
    "/learner/targets",
    getLearnerKey(),
    null,
    "Your learning points could not be loaded.",
  )) as LearningTargetsResponse;
}

export async function setTargetRetired(
  targetId: string,
  retired: boolean,
): Promise<UpdateTargetResponse> {
  const request: UpdateTargetRequest = { retired };
  return (await sendRequest(
    "PUT",
    `/learner/targets/${targetId}`,
    getLearnerKey(),
    request,
    "Your choice could not be saved. Try again.",
  )) as UpdateTargetResponse;
}
