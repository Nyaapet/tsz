"use client";

import { ListSkeleton } from "@/features/shell/Loading";
import {
  DialogScrollBody,
  LibraryDialog
} from "@/features/wordlist/components/LibraryDialog";
import { StartWaitCancelled, usePlanStart } from "./usePlanStart";
import { rejectedLearningIntent, sendLearningIntent } from "./learningIntent";
import { randomUuid } from "@tsz/shared";
import {
  webCommon,
  localText,
  webErrorText,
  type WebNotice,
  type WebText
} from "@/i18n/catalog";

import { useWebText } from "@/i18n/client";
import { useReloadProtection } from "@tsz/shared/recovery";
import { webTask } from "@/i18n/messages/task";
import { webFollowAlong } from "@/i18n/messages/wordlist/follow-along";

import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { HttpError } from "@tsz/api-client";
import type {
  CreateLearningPlan,
  PreviewLearningPlan,
  LearningTaskType,
  LearningQuestionType,
  LearningPlan,
  StartLearningRun,
  Wordlist
} from "@tsz/types";
import { BookOpen, Minus, Plus, X } from "@/icons";
import { Button, Input } from "@tsz/ui/components";
import { api } from "@/lib/request";
import { useOpenPracticeRun } from "@/features/practice/useOpenPracticeRun";
import { useUserStore } from "@/stores/user";
import {
  PageShell,
  PageHeader,
  PageNotice,
  Segmented
} from "@/features/shell/Page";
import { PlanSourcePicker, type SelectedSource } from "./PlanSourcePicker";
import { ChoiceUnavailableItems } from "./ChoiceScopePreview";
import {
  PracticeReadinessPreview,
  questionLabels,
  SkillExclusion
} from "./PracticeReadinessPreview";
import {
  currentLearningDay,
  firstEndDate,
  PlanDateRange,
  type PlanDates
} from "./PlanDateRange";
import { missingPlans } from "./plan-api";
export function LearningPlanCreator({
  userId,
  wordlistId,
  weakFrom,
  space,
  dialog,
  owned = false,
  directPractice = false
}: {
  userId: string;
  wordlistId?: string;
  weakFrom?: string;
  space?: "owned" | "favorites";
  dialog?: { list: Wordlist; onClose: () => void };
  owned?: boolean;
  directPractice?: boolean;
}) {
  if (dialog)
    return (
      <PlanForm
        userId={userId}
        directPractice
        space={space}
        initialWordlist={dialog.list}
        onClose={dialog.onClose}
      />
    );
  if (!wordlistId) return <PlanForm userId={userId} />;
  return (
    <PreselectedPlan
      userId={userId}
      wordlistId={wordlistId}
      weakFrom={weakFrom}
      space={space}
      owned={owned}
      directPractice={directPractice}
    />
  );
}
function PreselectedPlan({
  userId,
  wordlistId,
  weakFrom,
  space,
  owned,
  directPractice
}: {
  userId: string;
  wordlistId: string;
  weakFrom?: string;
  space?: "owned" | "favorites";
  owned: boolean;
  directPractice: boolean;
}) {
  const uiText = useWebText(webTask);
  const back = directPractice
    ? {
        href: space
          ? `/account/wordlists?space=${space}&wordlist=${encodeURIComponent(wordlistId)}`
          : `${owned ? "/account" : ""}/wordlists/${wordlistId}`,
        label: localText(webTask, "webTask:back_to_word_list")
      }
    : {
        href: "/student/practice",
        label: localText(webTask, "webTask:my_tasks")
      };
  const source = useQuery({
    queryKey: ["learning-plan-source", userId, wordlistId, owned],
    queryFn: ({ signal }) =>
      owned
        ? api.wordList.myDetail(wordlistId, { signal })
        : api.wordList.get(wordlistId, { signal }),
    retry: false,
    refetchOnWindowFocus: false
  });
  if (!source.data)
    return (
      <PageShell>
        <PageHeader
          title={
            directPractice
              ? uiText("webTask:start_practice")
              : uiText("webTask:create_task")
          }
          back={{ ...back, label: uiText(back.label) }}
        />
        {source.isError ? (
          <PageNotice tone="error">
            {uiText(
              "webTask:the_word_list_does_not_exist_is_inaccessible_or_cannot_be_loaded"
            )}
            <Button variant="link" onClick={() => void source.refetch()}>
              {uiText("webTask:retry")}
            </Button>
            <Button asChild variant="link">
              <Link href={directPractice ? "/wordlists" : "/student/tasks/new"}>
                {uiText("webTask:choose_another_word_list")}
              </Link>
            </Button>
          </PageNotice>
        ) : (
          <ListSkeleton>
            {uiText("webTask:loading_current_word_list")}
          </ListSkeleton>
        )}
      </PageShell>
    );
  return (
    <PlanForm
      userId={userId}
      initialWordlist={source.data}
      weakFrom={weakFrom}
      space={space}
      sourceError={source.isError}
      onRetrySource={() => void source.refetch()}
      directPractice={directPractice}
      back={back}
    />
  );
}
function suggestedPracticeName(source: string, text: WebText<typeof webTask>) {
  const suffixLength = [...text("webTask:v0_practice", { v0: "" })].length;
  return text("webTask:v0_practice", {
    v0: [...source].slice(0, Math.max(0, 50 - suffixLength)).join("")
  });
}

function PlanForm({
  userId,
  initialWordlist,
  weakFrom,
  space,
  onClose,
  sourceError = false,
  onRetrySource,
  directPractice = false,
  back = {
    href: "/student/practice",
    label: localText(webTask, "webTask:my_tasks")
  }
}: {
  userId: string;
  initialWordlist?: Wordlist;
  weakFrom?: string;
  space?: "owned" | "favorites";
  onClose?: () => void;
  sourceError?: boolean;
  onRetrySource?: () => void;
  directPractice?: boolean;
  back?: { href: string; label: WebNotice };
}) {
  const uiText = useWebText(webTask);
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [name, setName] = useState(() =>
    initialWordlist ? suggestedPracticeName(initialWordlist.name, uiText) : ""
  );
  const [initialName] = useState(name);
  const [editingName, setEditingName] = useState(!initialWordlist);
  const nameEdited = useRef(false);
  const nameInput = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState<LearningTaskType>(
    directPractice ? "longterm" : "daily"
  );
  const selectionKey =
    directPractice && initialWordlist
      ? `wordlist-practice-types:${userId}:${initialWordlist.id}`
      : null;
  const [questionTypes, setQuestionTypes] = useState<LearningQuestionType[]>(
    () => {
      if (selectionKey && typeof window !== "undefined") {
        try {
          const saved: unknown = JSON.parse(
            sessionStorage.getItem(selectionKey) ??
              localStorage.getItem(selectionKey) ??
              "null"
          );
          if (
            Array.isArray(saved) &&
            saved.length > 0 &&
            saved.length <= 5 &&
            new Set(saved).size === saved.length &&
            saved.every(
              (type) =>
                (type === "dictation" && saved.length === 1) ||
                type === "spelling_zh_to_en" ||
                type === "choice_zh_to_en" ||
                type === "multi_select_en_to_zh" ||
                type === "follow_along" ||
                type === "translation_zh_to_en" ||
                type === "handwriting_zh_to_en"
            )
          ) {
            return [
              ...new Set(
                (saved as LearningQuestionType[]).map((type) =>
                  type === "handwriting_zh_to_en" ? "spelling_zh_to_en" : type
                )
              )
            ];
          }
        } catch {
          // Browser storage is optional; the server owns practice progress.
        }
      }
      return ["spelling_zh_to_en"];
    }
  );
  const [savedQuestionTypes, setSavedQuestionTypes] = useState(() =>
    questionTypes.join(",")
  );
  function updateQuestionTypes(next: LearningQuestionType[]) {
    setQuestionTypes(next);
    if (!selectionKey) return;
    try {
      sessionStorage.setItem(selectionKey, JSON.stringify(next));
      setSavedQuestionTypes(next.join(","));
    } catch {
      // A storage restriction must not prevent starting the server-backed practice.
    }
  }
  const dictation = questionTypes.includes("dictation");
  const choice = questionTypes.includes("choice_zh_to_en");
  const multi = questionTypes.includes("multi_select_en_to_zh");
  const spelling = questionTypes.includes("spelling_zh_to_en");
  const followAlong = questionTypes.includes("follow_along");
  const translation = questionTypes.includes("translation_zh_to_en");
  const mixedPractice = choice && spelling;
  const validQuestionTypes = questionTypes.length > 0;
  const capabilities = useQuery({
    queryKey: ["learning", userId, "capabilities"],
    queryFn: ({ signal }) => api.learning.capabilities({ signal }),
    retry: false
  });
  const capabilitiesFailed =
    capabilities.isError &&
    !(
      capabilities.error instanceof HttpError &&
      capabilities.error.status === 404
    );
  const advertisedCapabilities = capabilities.isError
    ? undefined
    : capabilities.data;
  const masterySupported =
    advertisedCapabilities?.practice_modes?.includes("mastery_v1") === true;
  const weakSkillRun = weakFrom?.startsWith("skill.")
    ? weakFrom.slice(6)
    : undefined;
  const skillsSupported =
    advertisedCapabilities?.practice_modes?.includes("skill_v1") === true &&
    (!weakFrom || !!weakSkillRun);
  // The older translation mode needs a reviewer. Skill translations can still
  // check exact matches and report unassessed answers without one.
  const skillText =
    skillsSupported &&
    advertisedCapabilities.practice_features?.includes("skill_text_v1") ===
      true;
  const dictationSupported =
    skillsSupported &&
    advertisedCapabilities.practice_features?.includes("dictation_v1") === true;
  const skillMode =
    skillsSupported && !followAlong && ((!multi && !translation) || skillText);
  const dailyLimit = skillMode || masterySupported ? 20 : 200;
  const adaptive =
    directPractice &&
    !skillMode &&
    advertisedCapabilities?.practice_modes?.includes("adaptive_v1") === true;
  const meaningChoiceSupported =
    (skillText && !followAlong) ||
    advertisedCapabilities?.question_types.includes("choice_en_to_zh") === true;
  // The persisted checkbox is a choice preference; the service decides the direction.
  const choiceType = meaningChoiceSupported
    ? "choice_en_to_zh"
    : "choice_zh_to_en";
  const choiceSupported =
    (skillMode && meaningChoiceSupported) ||
    (advertisedCapabilities?.question_types.includes(choiceType) === true &&
      advertisedCapabilities.choice_policies?.includes("strict_tiered_v1") ===
        true);
  const mixedSupported =
    advertisedCapabilities?.choice_policies?.includes("mixed_tiered_v1") ===
    true;
  const multiSupported =
    (skillText && !followAlong) ||
    advertisedCapabilities?.question_types.includes("multi_select_en_to_zh") ===
      true;
  const formSpellingSupported =
    advertisedCapabilities?.question_types.includes(
      "form_spelling_zh_to_en"
    ) === true;
  const choicePolicy =
    multi && choice
      ? spelling
        ? "multi_single_spelling_v1"
        : "multi_single_v1"
      : spelling
        ? "mixed_tiered_v1"
        : "strict_tiered_v1";
  const directSupported =
    advertisedCapabilities?.practice_features?.includes(
      "resume_wordlist_v1"
    ) === true;
  const followAlongSupported =
    advertisedCapabilities?.question_types.includes("follow_along") === true;
  const translationSupported =
    (skillText && !followAlong) ||
    advertisedCapabilities?.question_types.includes("translation_zh_to_en") ===
      true;
  const unsupportedSelection =
    (dictation && !dictationSupported) ||
    (!!weakFrom && (weakSkillRun ? !skillMode : !adaptive)) ||
    (followAlong && !followAlongSupported) ||
    (translation && !translationSupported) ||
    (choice && !choiceSupported) ||
    (!skillMode && mixedPractice && !mixedSupported && !multi) ||
    (multi &&
      (!multiSupported ||
        (!skillMode &&
          !advertisedCapabilities?.choice_policies?.includes(choicePolicy)))) ||
    (directPractice && !directSupported);
  const [selected, setSelected] = useState<SelectedSource[]>(
    initialWordlist ? [{ wordlist: initialWordlist }] : []
  );
  const sourceUnavailable =
    sourceError && selected.some((s) => s.wordlist.id === initialWordlist?.id);
  const [picker, setPicker] = useState(false);
  const [count, setCount] = useState("10");
  const [dates, setDates] = useState<PlanDates | null>(null);
  const [error, setError] = useState<WebNotice>("");
  const [acceptedPreview, setAcceptedPreview] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [unknown, setUnknown] = useState(false);
  const intent = useRef<CreateLearningPlan | null>(null);
  const [createdPlan, setCreatedPlan] = useState<LearningPlan | null>(null);
  const changed =
    name !== initialName ||
    kind !== (directPractice ? "longterm" : "daily") ||
    questionTypes.join(",") !== savedQuestionTypes ||
    count !== "10" ||
    !!dates ||
    selected.length !== (initialWordlist ? 1 : 0) ||
    selected.some((item) => item.wordlist.id !== initialWordlist?.id);
  const clearProtection = useReloadProtection(
    "learning-plan",
    busy ? "saving" : unknown || (!createdPlan && changed) ? "dirty" : "clean"
  );
  const startIntent = useRef<StartLearningRun | null>(null);
  const openPracticeRun = useOpenPracticeRun(() => {
    intent.current = null;
    startIntent.current = null;
    setUnknown(false);
    setCreatedPlan(null);
  });
  const openRun = (runId: string) =>
    openPracticeRun(
      `/student/practice/${runId}${space ? "?space=" + space : ""}`,
      clearProtection
    );
  const controller = useRef<AbortController | null>(null);
  useEffect(() => {
    const c = new AbortController();
    controller.current = c;
    return () => c.abort();
  }, []);
  const current = () =>
    !controller.current?.signal.aborted &&
    useUserStore.getState().user?.id === userId;
  const { start, waiting } = usePlanStart(userId, current);
  const n = Number(count);
  const validCount =
    kind === "longterm" ||
    (Number.isInteger(n) && n >= 1 && n <= dailyLimit && count.trim() !== "");
  const errors: Record<string, string | undefined> = {
    "question-types": !validQuestionTypes
      ? uiText("webTask:select_at_least_one_question_type")
      : undefined,
    name:
      submitted && (!name.trim() || [...name.trim()].length > 50)
        ? uiText("webTask:enter_a_task_name_of_1_50_characters")
        : undefined,
    sources:
      submitted && !selected.length
        ? uiText("webTask:select_1_5_word_lists")
        : undefined,
    count: !validCount
      ? uiText("webTask:daily_question_count_must_be_an_integer_from_1_to_v0", {
          v0: dailyLimit
        })
      : undefined
  };
  const input: PreviewLearningPlan = {
    ...(weakFrom ? { weak_from_run_id: weakSkillRun ?? weakFrom } : {}),
    ...(translation && !skillMode
      ? {
          translation_mode: questionTypes.length === 1 ? "only_v1" : "mixed_v1"
        }
      : {}),
    ...(followAlong
      ? {
          follow_along_mode:
            choice || multi || spelling ? "mixed_v1" : "only_v1"
        }
      : {}),
    ...(skillMode
      ? {
          practice_mode: "skill_v1" as const,
          skill_config: {
            entry: directPractice ? ("wordlist" as const) : ("plan" as const),
            question_types: [
              ...(choice ? ["single_choice" as const] : []),
              ...(multi ? ["multi_select" as const] : []),
              ...(dictation ? ["dictation" as const] : []),
              ...(spelling ? ["spelling" as const] : []),
              ...(translation ? ["translation" as const] : [])
            ]
          }
        }
      : adaptive
        ? { practice_mode: "adaptive_v1" as const }
        : masterySupported
          ? { practice_mode: "mastery_v1" as const }
          : {}),
    ...(skillMode
      ? {}
      : multi || choice
        ? {
            question_type: multi
              ? ("multi_select_en_to_zh" as const)
              : choiceType,
            choice_policy: choicePolicy
          }
        : spelling && formSpellingSupported
          ? {
              question_type: "form_spelling_zh_to_en" as const,
              ...(directPractice && !adaptive ? { reuse_active: true } : {})
            }
          : {}),
    task_type: kind,
    wordlist_ids: selected.map((s) => s.wordlist.id),
    daily_question_count: kind === "daily" ? n : null,
    schedule: kind === "daily" ? dates : null
  };
  const serialized = JSON.stringify(input);
  const [debounced, setDebounced] = useState(serialized);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(serialized), 250);
    return () => clearTimeout(t);
  }, [serialized]);
  const includeReadiness = !directPractice;
  const preview = useQuery({
    queryKey: [
      "learning-plans",
      userId,
      "v1",
      "preview",
      serialized,
      includeReadiness
    ],
    enabled:
      !sourceUnavailable &&
      !unknown &&
      !busy &&
      !createdPlan &&
      !capabilities.isPending &&
      !capabilitiesFailed &&
      !unsupportedSelection &&
      selected.length > 0 &&
      validCount &&
      validQuestionTypes &&
      debounced === serialized,
    queryFn: ({ signal }) =>
      api.learningPlans.preview(JSON.parse(serialized) as PreviewLearningPlan, {
        includeReadiness,
        signal
      }),
    retry: false,
    // Adaptive previews identify a live run. Reopening must see a newly
    // started or completed run even within the default one-minute cache window.
    ...(adaptive || skillMode ? { staleTime: 0 } : {}),
    refetchOnWindowFocus:
      directPractice && !adaptive && !skillMode
        ? (query) => query.state.data?.eligible_count === 0
        : "always"
  });
  const previewInFlight = preview.fetchStatus !== "idle";
  const [previewSelection, setPreviewSelection] = useState({
    input: serialized,
    changing: false
  });
  if (directPractice && previewSelection.input !== serialized) {
    setPreviewSelection({ input: serialized, changing: true });
  } else if (
    previewSelection.changing &&
    debounced === serialized &&
    !previewInFlight &&
    !preview.isPending
  ) {
    setPreviewSelection({ input: serialized, changing: false });
  }
  const pendingPreview =
    capabilities.isPending ||
    capabilitiesFailed ||
    debounced !== serialized ||
    (directPractice
      ? previewInFlight &&
        (adaptive || skillMode || !preview.data || previewSelection.changing)
      : preview.isFetching);
  const dateInputsValid =
    kind === "daily" &&
    selected.length > 0 &&
    !sourceUnavailable &&
    validQuestionTypes &&
    !unsupportedSelection &&
    validCount;
  const datePreview =
    dateInputsValid && !pendingPreview && !preview.isError
      ? preview.data
      : undefined;
  const today = preview.data?.business_day ?? currentLearningDay();
  const estimate = datePreview?.estimated_learning_days;
  const minimumDays = Math.max(1, estimate ?? 1);
  let dateError: string | undefined;
  if (kind === "daily") {
    if (!dates) dateError = uiText("webTask:dates_needed");
    else if (dates.start_date < today) dateError = uiText("webTask:dates_past");
    else if (dates.end_date < firstEndDate(dates.start_date, minimumDays))
      dateError = uiText("webTask:dates_short");
  }
  // A short or expired range must remain editable even when preview rejects it.
  const canPickDates =
    dateInputsValid && !pendingPreview && (datePreview?.can_create || !!dates);
  const locked = busy || unknown || !!createdPlan;
  const followText = useWebText(webFollowAlong);
  const directFollow =
    directPractice && followAlong && questionTypes.length === 1;
  const directSingleChoice =
    directPractice && choice && questionTypes.length === 1;
  const partialChoice = (preview.data?.choice?.unavailable_count ?? 0) > 0;
  const needsChoiceConfirmation =
    !skillMode && partialChoice && !directSingleChoice;
  const acceptedChoice = acceptedPreview === preview.data?.preview_fingerprint;
  async function submit() {
    if (
      busy ||
      (!directPractice && createdPlan) ||
      (sourceUnavailable && !intent.current)
    )
      return;
    setError("");
    if (!intent.current) {
      setSubmitted(true);
      if (
        !name.trim() ||
        [...name.trim()].length > 50 ||
        !selected.length ||
        !validCount ||
        !validQuestionTypes ||
        unsupportedSelection ||
        !!dateError ||
        preview.isError
      ) {
        requestAnimationFrame(() =>
          form.current
            ?.querySelector<HTMLElement>('[aria-invalid="true"]')
            ?.focus()
        );
        return;
      }
      if (!preview.data?.can_create || pendingPreview) {
        setError(
          directPractice
            ? localText(
                webTask,
                "webTask:wait_for_the_eligible_question_preview_before_starting"
              )
            : localText(
                webTask,
                "webTask:wait_for_the_eligible_question_preview_before_creating"
              )
        );
        return;
      }
      if (needsChoiceConfirmation && !acceptedChoice) {
        setError(
          directPractice
            ? localText(
                webTask,
                "webTask:check_unavailable_content_and_confirm_you_will_practise_only_available_c"
              )
            : localText(
                webTask,
                "webTask:check_unavailable_content_and_confirm_the_task_will_use_only_available_c"
              )
        );
        return;
      }
      intent.current = {
        ...input,
        ...(directPractice && !skillMode ? { reuse_active: true } : {}),
        ...(!skillMode && partialChoice ? { accept_partial_choice: true } : {}),
        name: name.trim(),
        idempotency_key: randomUuid(),
        preview_fingerprint: preview.data.preview_fingerprint
      };
    }
    setBusy(true);
    let result = createdPlan;
    try {
      if (result && !startIntent.current) {
        result = await api.learningPlans.detail(result.task.id, {
          signal: controller.current?.signal
        });
      }
      result ??= await sendLearningIntent(
        userId,
        "create",
        intent.current,
        current,
        (body) =>
          api.learningPlans.create(body, {
            signal: controller.current?.signal
          })
      );
      if (!current()) return;
      if (directPractice) {
        if (selectionKey && (adaptive || skillMode)) {
          try {
            localStorage.setItem(selectionKey, JSON.stringify(questionTypes));
          } catch {
            // The server can still resume the same selection without browser storage.
          }
        }
        setCreatedPlan(result);
        if (
          result.current_run?.state === "active" ||
          (result.mode === "adaptive_v1" &&
            result.current_run?.state === "completed")
        ) {
          openRun(result.current_run.id);
          return;
        }
        if (result.can_start === false) {
          router.push(`/student/tasks/${result.task.id}`);
          return;
        }
        startIntent.current ??= {
          idempotency_key: randomUuid(),
          expected_revision: result.task.revision,
          after_run_id: result.current_run?.id ?? null
        };
        const taskId = result.task.id;
        const run = await sendLearningIntent(
          userId,
          "start:" + taskId,
          startIntent.current,
          current,
          (body) =>
            start(taskId, body, {
              signal: controller.current?.signal
            })
        );
        if (current()) openRun(run.id);
      } else {
        setCreatedPlan(result);
        router.push(`/student/tasks/${result.task.id}`);
      }
    } catch (e) {
      if (e instanceof StartWaitCancelled) return;
      if (current()) {
        setError(
          missingPlans(e)
            ? directPractice
              ? localText(
                  webTask,
                  "webTask:practice_is_not_available_yet_try_again_later"
                )
              : localText(
                  webTask,
                  "webTask:coverage_tasks_are_not_available_yet_your_draft_is_preserved_try_again_l"
                )
            : webErrorText(
                e,
                directPractice
                  ? localText(webTask, "webTask:could_not_start_try_again")
                  : localText(webTask, "webTask:could_not_create_try_again")
              )
        );
        const definite = rejectedLearningIntent(e);
        setUnknown(!definite);
        if (definite && !result) {
          intent.current = null;
          if (e.status === 409) await preview.refetch();
        } else if (definite && result) {
          startIntent.current = null;
        }
      }
    } finally {
      if (current()) setBusy(false);
    }
  }
  const field = (id: string) => ({
    id: `plan-${id}`,
    "aria-invalid": !!errors[id],
    "aria-describedby":
      errors[id] || (id === "name" && [...name].length >= 40) || id === "count"
        ? `plan-${id}-message`
        : undefined
  });
  const rowClass = onClose
    ? "grid gap-3 border-b border-border/60 pb-4"
    : "grid gap-3 border-b border-border/60 py-4 sm:grid-cols-[112px_minmax(0,1fr)] sm:gap-4";
  const captionClass = "text-sm font-medium sm:pt-3";
  const exclusionLabels = {
    unavailable_entries: localText(webTask, "webTask:entry_unavailable"),
    context_dependent: localText(webTask, "webTask:context_required"),
    no_chinese_definition: localText(
      webTask,
      "webTask:missing_chinese_definition"
    ),
    no_base_form: localText(
      webTask,
      "webTask:the_spelling_cannot_be_used_for_practice"
    ),
    answer_in_prompt: localText(
      webTask,
      "webTask:the_prompt_contains_the_answer"
    )
  };
  const actions = (
    <div
      className={
        onClose
          ? "flex shrink-0 justify-end gap-2 border-t border-border pt-3"
          : "flex justify-end gap-2"
      }
    >
      {onClose ? (
        <Button variant="ghost" type="button" onClick={onClose} disabled={busy}>
          {uiText("webTask:cancel")}
        </Button>
      ) : (
        <Button asChild variant="ghost">
          <Link href={back.href}>{uiText("webTask:cancel")}</Link>
        </Button>
      )}
      <Button
        type="submit"
        className={onClose ? "min-h-11 flex-1" : "rounded-xl"}
        disabled={
          busy ||
          (!directPractice && !!createdPlan) ||
          (!unknown &&
            !createdPlan &&
            (sourceUnavailable ||
              pendingPreview ||
              !validQuestionTypes ||
              unsupportedSelection ||
              !!dateError ||
              preview.isError ||
              !validCount ||
              !preview.data?.can_create ||
              (needsChoiceConfirmation && !acceptedChoice)))
        }
      >
        {directPractice
          ? busy
            ? uiText("webTask:starting")
            : unknown || createdPlan
              ? uiText("webTask:retry_starting_practice")
              : preview.data?.adaptive
                ? uiText("webTask:continue_practice")
                : uiText(
                    onClose
                      ? "webTask:enter_practice"
                      : "webTask:start_practice"
                  )
          : busy
            ? uiText("webTask:creating")
            : unknown
              ? uiText("webTask:retry_original_creation_request")
              : uiText("webTask:create_task")}
      </Button>
    </div>
  );
  const fields = (
    <>
      <div className="mx-auto w-full max-w-[800px]">
        {onClose ? (
          <p className="mb-3 break-words text-sm text-foreground-muted">
            {initialWordlist?.name}
          </p>
        ) : (
          <PageHeader
            back={{ ...back, label: uiText(back.label) }}
            title={
              directPractice
                ? weakFrom
                  ? uiText("webTask:adaptive_weak_list", {
                      v0: initialWordlist!.name
                    })
                  : initialWordlist!.name
                : uiText("webTask:create_task")
            }
          />
        )}
        {capabilitiesFailed && (
          <PageNotice tone="error">
            {uiText(
              "webTask:could_not_load_practice_options_retry_before_starting"
            )}
            <Button
              type="button"
              variant="link"
              onClick={() => void capabilities.refetch()}
            >
              {uiText("webTask:reload_practice_options")}
            </Button>
          </PageNotice>
        )}
        {!capabilities.isPending &&
          !capabilitiesFailed &&
          unsupportedSelection && (
            <PageNotice tone="error">
              {directPractice && !directSupported
                ? uiText(
                    "webTask:this_service_does_not_support_resuming_word_list_practice_yet_continue_e"
                  )
                : dictation && !dictationSupported
                  ? uiText("webTask:dictation_unavailable")
                  : translation && !translationSupported
                    ? uiText(
                        skillText && followAlong
                          ? "webTask:skill_translation_mixed_unavailable"
                          : "webTask:translation_unavailable"
                      )
                    : followAlong && !followAlongSupported
                      ? uiText("webTask:follow_along_unavailable")
                      : multi && !multiSupported
                        ? uiText("webTask:multi_select_unsupported")
                        : choice && !choiceSupported
                          ? uiText(
                              "webTask:this_service_does_not_support_multiple_choice_yet_choose_spelling_first"
                            )
                          : uiText(
                              "webTask:this_service_does_not_support_combined_question_types_yet_choose_one_typ"
                            )}
              {directPractice && !directSupported && (
                <Button asChild variant="link">
                  <Link href="/student/practice">
                    {uiText("webTask:my_tasks")}
                  </Link>
                </Button>
              )}
            </PageNotice>
          )}
        {sourceUnavailable && (
          <PageNotice tone="error">
            {directPractice
              ? uiText(
                  "webTask:could_not_confirm_word_list_availability_try_again"
                )
              : uiText(
                  "webTask:could_not_confirm_word_list_availability_your_draft_is_preserved_retry_o"
                )}
            <Button type="button" variant="link" onClick={onRetrySource}>
              {uiText("webTask:retry")}
            </Button>
          </PageNotice>
        )}
        <div
          className={
            onClose
              ? undefined
              : "rounded-2xl border border-border bg-surface px-5 pt-2 sm:px-7"
          }
        >
          {!directPractice && (
            <>
              <section aria-labelledby="sources-title" className={rowClass}>
                <h2 id="sources-title" className={captionClass}>
                  {uiText("webTask:word_lists_2")}
                </h2>
                <div className="min-w-0">
                  {selected.length > 0 && (
                    <ul className="space-y-3">
                      {selected.map(({ wordlist: w, personalName }) => (
                        <li key={w.id} className="flex items-center gap-3">
                          <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-muted text-primary">
                            <BookOpen className="size-5" aria-hidden />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p
                              className="truncate text-sm font-medium"
                              title={w.name}
                            >
                              {w.name}
                            </p>
                            {personalName && personalName !== w.name && (
                              <p className="truncate text-xs text-foreground-muted">
                                {uiText("webTask:note_v0_2", {
                                  v0: personalName
                                })}
                              </p>
                            )}
                            <p className="mt-1 text-xs text-foreground-muted">
                              {uiText("webTask:v0_entries_2", {
                                v0: w.item_count
                              })}
                            </p>
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            disabled={locked}
                            aria-label={uiText("webTask:remove_v0", {
                              v0: w.name
                            })}
                            onClick={() =>
                              setSelected((old) =>
                                old.filter((s) => s.wordlist.id !== w.id)
                              )
                            }
                          >
                            <X className="size-4" aria-hidden />
                          </Button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <Button
                    {...field("sources")}
                    type="button"
                    size="compact"
                    variant={selected.length ? "link" : "outline"}
                    disabled={locked}
                    onClick={() => setPicker(true)}
                    className={
                      selected.length
                        ? "mt-1 px-0"
                        : "w-full justify-start rounded-xl"
                    }
                  >
                    {selected.length
                      ? uiText("webTask:change_word_lists_v0_5", {
                          v0: selected.length
                        })
                      : uiText("webTask:choose_word_lists")}
                  </Button>
                  {errors.sources && (
                    <p
                      id="plan-sources-message"
                      className="mt-2 text-xs text-danger"
                    >
                      {errors.sources}
                    </p>
                  )}
                </div>
              </section>
              <section className={rowClass}>
                <h2 className={captionClass}>{uiText("webTask:task_type")}</h2>
                <div>
                  <Segmented
                    label={uiText("webTask:task_type")}
                    value={kind}
                    options={[
                      { value: "daily", label: uiText("webTask:daily_task") },
                      {
                        value: "longterm",
                        label: uiText("webTask:long_term_task")
                      }
                    ]}
                    onChange={setKind}
                    disabled={locked}
                  />
                  {kind === "longterm" && (
                    <p className="mt-2 text-xs text-foreground-muted">
                      {uiText(
                        "webTask:no_daily_limit_continue_whenever_you_like"
                      )}
                    </p>
                  )}
                </div>
              </section>
            </>
          )}
          <section className={rowClass}>
            <div
              className={
                onClose
                  ? "flex items-center justify-between"
                  : "flex items-center justify-between sm:block"
              }
            >
              <h2 id="plan-types-label" className={captionClass}>
                {uiText("webTask:question_types")}
              </h2>
              <span className="text-xs text-foreground-muted sm:mt-1 sm:block">
                {uiText("webTask:select_one_or_more")}
              </span>
            </div>
            <div>
              <fieldset
                disabled={locked}
                aria-labelledby="plan-types-label"
                aria-describedby={
                  errors["question-types"]
                    ? "plan-question-types-message"
                    : undefined
                }
                className={
                  onClose
                    ? "grid gap-2 max-sm:[&>label]:min-h-14 max-sm:[&>label]:py-1.5"
                    : multiSupported || multi
                      ? "grid gap-3 sm:grid-cols-3"
                      : "grid grid-cols-2 gap-3"
                }
              >
                {(
                  [
                    [
                      "choice_zh_to_en",
                      localText(webTask, "webTask:multiple_choice"),
                      localText(
                        webTask,
                        meaningChoiceSupported
                          ? "webTask:read_english_choose_chinese"
                          : "webTask:read_chinese_choose_english"
                      )
                    ],
                    ...(multiSupported || multi
                      ? ([
                          [
                            "multi_select_en_to_zh",
                            localText(webTask, "webTask:multi_select"),
                            localText(webTask, "webTask:choose_all_meanings")
                          ]
                        ] as const)
                      : []),
                    [
                      "spelling_zh_to_en",
                      localText(webTask, "webTask:spelling"),
                      localText(
                        webTask,
                        skillText && !followAlong
                          ? "webTask:skill_spell"
                          : "webTask:read_chinese_write_english"
                      )
                    ],
                    ...(dictationSupported || dictation
                      ? ([
                          [
                            "dictation",
                            localText(webTask, "webTask:dictation"),
                            localText(webTask, "webTask:dictation_option")
                          ]
                        ] as const)
                      : []),
                    [
                      "follow_along",
                      localText(webTask, "webTask:follow_along"),
                      localText(webTask, "webTask:listen_and_read_aloud")
                    ],
                    ...(translationSupported || translation
                      ? ([
                          [
                            "translation_zh_to_en",
                            localText(webTask, "webTask:translation"),
                            localText(
                              webTask,
                              "webTask:translate_chinese_into_english"
                            )
                          ]
                        ] as const)
                      : [])
                  ] as const
                )
                  .filter(
                    ([value]) =>
                      value !== "follow_along" ||
                      followAlongSupported ||
                      followAlong
                  )
                  .map(([value, label, description]) => (
                    <label
                      key={value}
                      className="flex min-h-16 cursor-pointer items-center gap-2 rounded-xl border border-border px-3 py-2 has-checked:border-primary has-checked:bg-primary-muted has-disabled:cursor-not-allowed has-disabled:opacity-60 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary"
                    >
                      <input
                        type="checkbox"
                        name="question-type"
                        value={value}
                        className="size-4 shrink-0 accent-primary"
                        checked={questionTypes.includes(value)}
                        disabled={
                          value === "choice_zh_to_en" &&
                          !choiceSupported &&
                          !questionTypes.includes(value)
                        }
                        aria-invalid={!validQuestionTypes}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          updateQuestionTypes(
                            checked
                              ? value === "dictation" || dictation
                                ? [value]
                                : [...questionTypes, value]
                              : questionTypes.filter((type) => type !== value)
                          );
                        }}
                      />
                      <span>
                        <span className="block text-sm font-medium">
                          {uiText(label)}
                        </span>{" "}
                        <span className="mt-1 block text-xs text-foreground-muted">
                          {uiText(description)}
                        </span>
                      </span>
                    </label>
                  ))}
              </fieldset>
              {!choiceSupported && !capabilitiesFailed && (
                <p className="mt-2 text-xs text-foreground-muted">
                  {capabilities.isPending
                    ? uiText("webTask:checking_multiple_choice_availability")
                    : directPractice
                      ? uiText(
                          "webTask:multiple_choice_is_not_ready_yet_you_can_practise_spelling"
                        )
                      : uiText(
                          "webTask:multiple_choice_is_not_ready_yet_you_can_create_a_spelling_task"
                        )}
                </p>
              )}
              {errors["question-types"] && (
                <p
                  id="plan-question-types-message"
                  className="mt-2 text-xs text-danger"
                >
                  {errors["question-types"]}
                </p>
              )}
            </div>
          </section>
          {kind === "daily" && (
            <>
              <section className={rowClass}>
                <label htmlFor="plan-count" className={captionClass}>
                  {uiText("webTask:daily_questions")}
                </label>
                <div>
                  <div className="flex items-center gap-3">
                    <div className="inline-flex items-stretch overflow-hidden rounded-xl border border-border">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-auto rounded-none focus-visible:-outline-offset-2"
                        aria-label={uiText("webTask:reduce_daily_questions")}
                        disabled={locked || (validCount && n <= 1)}
                        onClick={() =>
                          setCount(
                            String(
                              Math.max(
                                1,
                                Math.min(
                                  dailyLimit,
                                  (Number.isFinite(n) ? Math.ceil(n) : 2) - 1
                                )
                              )
                            )
                          )
                        }
                      >
                        <Minus className="size-4" aria-hidden />
                      </Button>
                      <Input
                        {...field("count")}
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={dailyLimit}
                        step={1}
                        disabled={locked}
                        value={count}
                        onChange={(e) => setCount(e.target.value)}
                        className="w-14 rounded-none border-0 px-0 text-center shadow-none focus-visible:ring-inset [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-auto rounded-none focus-visible:-outline-offset-2"
                        aria-label={uiText("webTask:increase_daily_questions")}
                        disabled={locked || (validCount && n >= dailyLimit)}
                        onClick={() =>
                          setCount(
                            String(
                              Math.max(
                                1,
                                Math.min(
                                  dailyLimit,
                                  (Number.isFinite(n) ? Math.floor(n) : 0) + 1
                                )
                              )
                            )
                          )
                        }
                      >
                        <Plus className="size-4" aria-hidden />
                      </Button>
                    </div>
                    <span className="text-sm text-foreground-muted">
                      {uiText("webTask:questions_day")}
                    </span>
                  </div>
                  <p
                    id="plan-count-message"
                    className={`mt-2 text-xs ${errors.count ? "text-danger" : "text-foreground-muted"}`}
                  >
                    {errors.count ??
                      (skillMode || masterySupported
                        ? uiText(
                            "webTask:retries_of_incorrect_answers_are_additional"
                          )
                        : uiText(
                            "webTask:1_200_questions_per_day_if_fewer_remain_in_a_cycle_complete_only_those"
                          ))}
                  </p>
                </div>
              </section>
              <section className={rowClass}>
                <div className="flex items-center justify-between sm:block">
                  <h2 className={captionClass}>
                    {uiText("webTask:start_and_end_dates")}
                  </h2>
                  <span className="text-xs text-foreground-muted sm:mt-1 sm:block">
                    {uiText("webTask:required")}
                  </span>
                </div>
                <div className="space-y-2">
                  <PlanDateRange
                    value={dates}
                    disabled={locked || !canPickDates}
                    minimumDays={minimumDays}
                    today={today}
                    invalid={!!dateError && (!!dates || submitted)}
                    onChange={setDates}
                  />
                  <div
                    id="plan-dates-message"
                    aria-live="polite"
                    className="space-y-1 text-xs text-foreground-muted"
                  >
                    {!dateInputsValid ? (
                      <p>{uiText("webTask:dates_prerequisites")}</p>
                    ) : (
                      datePreview &&
                      (datePreview.can_create || dates) && (
                        <>
                          <p>
                            {estimate == null
                              ? uiText("webTask:days_unknown")
                              : uiText(
                                  "webTask:at_the_planned_daily_rate_this_cycle_takes_about_v0_learning_days",
                                  { v0: estimate }
                                )}
                          </p>
                          {dateError && (dates || submitted) && (
                            <p className="text-danger">{dateError}</p>
                          )}
                        </>
                      )
                    )}
                  </div>
                </div>
              </section>
            </>
          )}
          {!directPractice && (
            <section className={rowClass}>
              <label htmlFor="plan-name" className={captionClass}>
                {uiText("webTask:task_name")}
              </label>
              <div>
                <div className="flex min-w-0 items-center gap-2">
                  <Input
                    {...field("name")}
                    ref={nameInput}
                    readOnly={!editingName && !errors.name}
                    value={name}
                    disabled={locked}
                    placeholder={uiText("webTask:enter_a_task_name")}
                    className={`min-w-0 flex-1 rounded-xl ${!editingName && !errors.name ? "border-transparent bg-transparent px-0 text-foreground-muted shadow-none" : ""}`}
                    onChange={(e) => {
                      nameEdited.current = true;
                      setName(e.target.value);
                    }}
                  />
                  <Button
                    type="button"
                    variant="link"
                    size="compact"
                    className="shrink-0 px-0"
                    disabled={locked}
                    onClick={() => {
                      if (editingName) {
                        if (name.trim() && [...name.trim()].length <= 50)
                          setEditingName(false);
                        else {
                          setSubmitted(true);
                          nameInput.current?.focus();
                        }
                      } else {
                        setEditingName(true);
                        nameInput.current?.focus();
                      }
                    }}
                  >
                    {editingName
                      ? uiText("webTask:done")
                      : uiText("webTask:edit")}
                  </Button>
                </div>
                {(errors.name || [...name].length >= 40) && (
                  <p
                    id="plan-name-message"
                    className={`mt-1 text-xs ${errors.name ? "text-danger" : "text-foreground-muted"}`}
                  >
                    {errors.name ??
                      uiText("webTask:v0_50_characters", {
                        v0: [...name].length
                      })}
                  </p>
                )}
              </div>
            </section>
          )}
          {selected.length > 0 &&
            !capabilitiesFailed &&
            !unsupportedSelection && (
              <section
                aria-label={uiText("webTask:question_preview")}
                aria-live="polite"
                className={
                  onClose
                    ? "py-2 text-sm"
                    : "border-b border-border py-4 text-sm"
                }
              >
                {pendingPreview ? (
                  <p role="status" className="text-foreground-muted">
                    {uiText(
                      directPractice
                        ? "webTask:preparing_practice"
                        : "webTask:calculating_eligible_questions"
                    )}
                  </p>
                ) : preview.isError ? (
                  <PageNotice tone="error">
                    {missingPlans(preview.error)
                      ? directPractice
                        ? uiText(
                            "webTask:practice_is_not_available_yet_try_again_later"
                          )
                        : uiText(
                            "webTask:coverage_tasks_are_not_ready_yet_your_draft_is_preserved"
                          )
                      : preview.error instanceof Error
                        ? uiText(
                            webErrorText(
                              preview.error,
                              localText(
                                webCommon,
                                "webCommon:response_unavailable"
                              )
                            )
                          )
                        : uiText("webTask:preview_failed")}
                    <Button
                      variant="link"
                      type="button"
                      onClick={() => void preview.refetch()}
                    >
                      {uiText("webTask:recalculate")}
                    </Button>
                  </PageNotice>
                ) : (
                  preview.data && (
                    <>
                      <div className="flex flex-wrap items-start gap-x-4 gap-y-1">
                        <p className="pt-1 font-medium">
                          {preview.data.skill_preview
                            ? uiText("webTask:skill_preview", {
                                v0: preview.data.skill_preview.main_count,
                                v1: preview.data.skill_preview.goal_count
                              })
                            : adaptive && preview.data.adaptive
                              ? uiText("webTask:adaptive_resume", {
                                  v0:
                                    preview.data.adaptive.total -
                                    preview.data.adaptive.remaining,
                                  v1: preview.data.adaptive.total,
                                  v2: preview.data.adaptive.remaining
                                })
                              : adaptive && preview.data.eligible_count > 0
                                ? uiText(
                                    directFollow
                                      ? "webTask:adaptive_speech"
                                      : "webTask:adaptive_range",
                                    { v0: preview.data.eligible_count }
                                  )
                                : directSingleChoice
                                  ? preview.data.eligible_count > 0
                                    ? uiText(
                                        masterySupported &&
                                          preview.data.eligible_count > 20
                                          ? "webTask:single_choice_meanings_with_batch_limit"
                                          : "webTask:single_choice_meanings",
                                        { v0: preview.data.eligible_count }
                                      )
                                    : uiText(
                                        "webTask:no_single_choice_meanings"
                                      )
                                  : uiText(
                                      "webTask:available_for_practice_v0",
                                      {
                                        v0: preview.data.eligible_count
                                      }
                                    )}
                        </p>
                        {skillMode &&
                          directPractice &&
                          preview.data.skill_preview?.legacy_resume_run_id && (
                            <Link
                              className="basis-full text-sm text-primary"
                              href={`/student/practice/${preview.data.skill_preview.legacy_resume_run_id}`}
                            >
                              {uiText("webTask:skill_legacy_continue")}
                            </Link>
                          )}
                        {(adaptive || (skillMode && directPractice)) &&
                          initialWordlist &&
                          preview.data.previous_practice && (
                            <div className="flex basis-full flex-wrap gap-3 text-sm text-primary">
                              <Link
                                href={`/student/practice/${preview.data.previous_practice.run_id}${space ? "?space=" + space : ""}`}
                              >
                                {uiText("webTask:previous_practice")}
                              </Link>
                              {preview.data.previous_practice.weak_count >
                                0 && (
                                <Link
                                  href={`/student/practice/new?wordlist=${initialWordlist.id}&source=${initialWordlist.state === "published" ? "public" : "owned"}&weakFrom=${skillMode ? "skill." : ""}${preview.data.previous_practice.run_id}${space ? "&space=" + space : ""}`}
                                >
                                  {uiText("webTask:adaptive_weak_again")} (
                                  {preview.data.previous_practice.weak_count})
                                </Link>
                              )}
                            </div>
                          )}
                        {directFollow && preview.data.eligible_count > 0 && (
                          <p className="basis-full text-xs leading-5 text-foreground-muted">
                            {followText(
                              preview.data.settings.english_variant === "BrE"
                                ? "webFollowAlong:british"
                                : "webFollowAlong:american"
                            )}
                            {" · "}
                            {followText("webFollowAlong:microphone_notice")}
                          </p>
                        )}
                        {directPractice &&
                          !adaptive &&
                          spelling &&
                          questionTypes.length === 1 &&
                          masterySupported &&
                          preview.data.eligible_count > 0 && (
                            <p className="basis-full text-xs text-foreground-muted">
                              {uiText("webTask:spelling_range_mastery")}
                            </p>
                          )}
                        <details className="min-w-0 flex-1 basis-44 text-xs text-foreground-muted">
                          <summary className="w-fit cursor-pointer py-1">
                            {uiText(
                              directSingleChoice && partialChoice
                                ? "webTask:view_skipped_meanings"
                                : "webTask:view_excluded_content_and_rules"
                            )}
                          </summary>
                          <div className="mt-2 space-y-2 rounded-xl bg-muted p-3">
                            {Object.entries(preview.data.exclusions)
                              .filter(([, v]) => v > 0)
                              .map(([key, count]) => (
                                <p key={key}>
                                  {uiText(
                                    exclusionLabels[
                                      key as keyof typeof exclusionLabels
                                    ]
                                  )}
                                  ：{count}
                                </p>
                              ))}
                            {preview.data.choice && (
                              <ChoiceUnavailableItems
                                preview={preview.data.choice}
                                multi={multi}
                              />
                            )}
                            <p>
                              {uiText(
                                "webTask:v0_v1_includes_v2_custom_words",
                                {
                                  v0: preview.data.settings.cefr_level,
                                  v1: preview.data.settings.english_variant,
                                  v2: preview.data.custom_word_count
                                }
                              )}
                            </p>
                            {!adaptive &&
                              !skillMode &&
                              !followAlong &&
                              !multi &&
                              (mixedPractice ? (
                                <p>
                                  {uiText(
                                    "webTask:multiple_choice_is_preferred_content_without_reliable_options_uses_spell"
                                  )}
                                </p>
                              ) : (
                                choice &&
                                !directSingleChoice && (
                                  <p>
                                    {uiText(
                                      "webTask:practise_only_content_with_reliable_multiple_choice_options_without_swit"
                                    )}
                                  </p>
                                )
                              ))}
                            <p>
                              {skillMode
                                ? uiText("webTask:skill_rule")
                                : adaptive
                                  ? directFollow
                                    ? followText(
                                        "webFollowAlong:microphone_notice"
                                      )
                                    : uiText("webTask:adaptive_rule")
                                  : directFollow && masterySupported
                                    ? followText("webFollowAlong:practice_rule")
                                    : masterySupported
                                      ? uiText(
                                          "webTask:new_words_reviews_and_retries_follow_mastery_each_practice_starts_with_u"
                                        )
                                      : kind === "daily"
                                        ? uiText(
                                            "webTask:cover_a_cycle_using_the_daily_question_count_the_final_day_covers_only_t"
                                          )
                                        : uiText(
                                            "webTask:cover_a_full_cycle_continue_across_days"
                                          )}
                            </p>
                          </div>
                        </details>
                      </div>
                      {preview.data.skill_preview && (
                        <div className="mt-2 flex flex-wrap gap-2 text-sm tabular-nums text-foreground-muted">
                          {preview.data.skill_preview.groups.map(
                            (group, index) => (
                              <span
                                className="rounded-lg bg-muted px-2 py-1"
                                key={index}
                              >
                                {Object.hasOwn(questionLabels, group.kind)
                                  ? uiText(
                                      questionLabels[
                                        group.kind as keyof typeof questionLabels
                                      ]
                                    )
                                  : group.kind}{" "}
                                × {group.size}
                              </span>
                            )
                          )}
                          {preview.data.skill_preview.exclusions.map(
                            ({ reason, count: total }) => (
                              <SkillExclusion
                                key={reason}
                                reason={reason}
                                count={total}
                              />
                            )
                          )}
                        </div>
                      )}
                      {directSingleChoice &&
                        partialChoice &&
                        preview.data.eligible_count > 0 && (
                          <p className="mt-2 text-sm text-foreground-muted">
                            {uiText(
                              "webTask:skip_meanings_without_single_choice_questions"
                            )}
                          </p>
                        )}
                      {needsChoiceConfirmation && preview.data.can_create && (
                        <label className="mt-3 flex min-h-11 cursor-pointer items-start gap-2 text-sm">
                          <input
                            type="checkbox"
                            className="mt-1 size-4 shrink-0 accent-primary"
                            disabled={locked || pendingPreview}
                            checked={acceptedChoice}
                            onChange={(e) =>
                              setAcceptedPreview(
                                e.target.checked
                                  ? preview.data!.preview_fingerprint
                                  : null
                              )
                            }
                          />
                          {uiText(
                            multi
                              ? "webTask:confirm_eligible_only"
                              : "webTask:use_only_these_v0_items_eligible_for_multiple_choice",
                            {
                              v0: preview.data.eligible_count
                            }
                          )}
                        </label>
                      )}
                      {!directPractice && preview.data.practice_readiness ? (
                        <PracticeReadinessPreview
                          rows={preview.data.practice_readiness}
                        />
                      ) : (
                        !preview.data.skill_preview &&
                        preview.data.translation_count !== undefined && (
                          <p className="mt-2 text-sm text-foreground-muted">
                            {uiText(
                              adaptive
                                ? "webTask:adaptive_translation_words"
                                : "webTask:translation_question_count",
                              {
                                v0: preview.data.translation_count
                              }
                            )}
                          </p>
                        )
                      )}
                      {preview.data.reasons.map((reason) => (
                        <p className="mt-2 text-sm text-danger" key={reason}>
                          {reason}
                        </p>
                      ))}
                    </>
                  )
                )}
              </section>
            )}
          <div className={onClose ? "space-y-3" : "space-y-3 py-4"}>
            {waiting}
            {error && (
              <p role="alert" className="text-sm text-danger">
                {uiText(error)}
              </p>
            )}
            {unknown && (
              <p className="text-sm text-foreground-muted">
                {directPractice
                  ? uiText(
                      "webTask:the_start_result_is_unconfirmed_retry_no_duplicate_practice_will_be_crea"
                    )
                  : uiText(
                      "webTask:the_creation_result_is_unconfirmed_your_draft_is_locked_retrying_uses_th"
                    )}
              </p>
            )}
            {directPractice && createdPlan && error && (
              <Button asChild variant="link">
                <Link href={`/student/tasks/${createdPlan.task.id}`}>
                  {uiText("webTask:view_saved_practice")}
                </Link>
              </Button>
            )}
            {!onClose && actions}
          </div>
        </div>
      </div>
    </>
  );
  const content = (
    <>
      <form
        ref={form}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
        className={
          onClose
            ? "flex min-h-0 flex-col [@media(max-height:20rem)]:shrink-0"
            : "mx-auto max-w-[800px]"
        }
      >
        {onClose ? (
          <DialogScrollBody
            label={uiText("webTask:choose_types")}
            className="min-h-0"
          >
            {fields}
          </DialogScrollBody>
        ) : (
          fields
        )}
        {onClose && actions}
      </form>
      {picker && (
        <PlanSourcePicker
          userId={userId}
          selected={selected}
          onClose={() => setPicker(false)}
          onConfirm={(items) => {
            setSelected(items);
            if (!nameEdited.current && !name && items[0]) {
              setName(suggestedPracticeName(items[0].wordlist.name, uiText));
              setEditingName(false);
            }
            setPicker(false);
          }}
        />
      )}
    </>
  );
  return onClose ? (
    <LibraryDialog
      sheet
      fitKeyboard
      className="max-h-[92vh] supports-[height:1dvh]:max-h-[92dvh]"
      title={uiText("webTask:choose_types")}
      busy={busy}
      onClose={onClose}
    >
      {content}
    </LibraryDialog>
  ) : (
    <PageShell size="lg">{content}</PageShell>
  );
}
