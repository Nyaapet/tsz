const learningCapabilities =
  "choice-v1,mastery-v1,wordlist-spelling-v1,strict-choice-v1,practice-config-v1,handwriting-v1,choice-en-to-zh-v1,unified-spelling-v1,mixed-follow-along-v1,multi-select-v1,translation-v1,wordlist-meanings-v1,adaptive-wordlist-v1,practice-display-v1,skill-practice-v1,skill-text-v1,dictation-v1";

export function learningOptions(
  options?: { signal?: AbortSignal },
  capability?:
    | "practice-readiness-v1,multiselect-diagnostics-v1"
    | "multiselect-diagnostics-v1"
    | "follow-along-readiness-v1"
    | "start-page-v1"
    | "start-page-v1,first-window-v1"
    | "run-page-v1"
    | "class-task-v2"
) {
  return {
    ...options,
    headers: {
      ...(capability === "class-task-v2"
        ? { "x-tsz-class-task-types": "v2" }
        : {}),
      "X-TSZ-Learning-Capabilities": capability
        ? `${learningCapabilities},${capability}`
        : learningCapabilities
    }
  };
}
