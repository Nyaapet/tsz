export interface AiModelSelection {
  source: "direct" | "chatgpt";
  provider_id: string;
  model_id: string;
}

export interface AiModelProbe extends AiModelSelection {
  name: string;
  enabled: boolean;
  status: "unverified" | "checking" | "available" | "unavailable";
  checked_at?: string | null;
  duration_ms?: number | null;
  http_status?: number | null;
  error?:
    | "disabled"
    | "not_configured"
    | "timeout"
    | "request_failed"
    | "invalid_response"
    | "interrupted"
    | "runtime_failed"
    | null;
  cost?: string | null;
}
export interface AiModelProbeReport {
  batch_id?: string | null;
  state: "idle" | "running" | "completed" | "interrupted";
  started_at?: string | null;
  finished_at?: string | null;
  models: AiModelProbe[];
}
