export interface NextStudioDocument {
  revision: number;
  /** UTF-8 编码最多 32 MiB。 */
  document: string;
}

export interface NextStudioYuqueInput {
  url: string;
}

export interface NextStudioYuqueDocument {
  title: string;
  /** 公开发布的正文，作为不可信输入解析，禁止直接插入页面。 */
  body_html: string;
}

export type NextStudioMode = "chat" | "template" | "preview";

export interface NextStudioMessage {
  role: "user" | "assistant";
  content: string;
}

export interface NextStudioReference {
  name: string;
  text: string;
}

export interface NextStudioImage {
  name: string;
  /** PNG、JPEG 或 WebP 的标准 Base64 Data URL。 */
  data_url: string;
}

export interface NextStudioChatInput {
  /** 默认 deepseek-flash。V4 Pro 仅支持文字。 */
  model?: "deepseek-flash" | "deepseek-v4-pro";
  /** 默认关闭推理。 */
  reasoning_effort?: "none" | "low" | "high" | "max";
  request_id: string;
  question: string;
  /** 最多 8192 条，每条最多 64000 字。 */
  history: NextStudioMessage[];
  instructions: string;
  /** 有序要求，最多 4096 条，每条 1 至 4000 字，合计最多 1048576 字。 */
  requirements?: string[];
  /** 原样保留续写前缀。前缀与本轮回复各最多 32000 字。 */
  continuation?: string;
  /** 仅 preview 模式可启用。成功时返回 JSON 文本。 */
  graded?: boolean;
  /** 显式请求时，首段正文前可收到一次上下文用量。 */
  context_report?: boolean;
  references: NextStudioReference[];
  /** 本轮最多 8 张。解码后单张上限 10 MiB，合计上限 16 MiB。 */
  images?: NextStudioImage[];
  mode: NextStudioMode;
}

export interface NextStudioContext {
  type: "context";
  input_tokens: number;
  sent_tokens: number;
  compressed: boolean;
}

export type NextStudioEvent =
  | NextStudioContext
  | { type: "delta"; text: string }
  | { type: "done" }
  | { type: "error"; code: string };
