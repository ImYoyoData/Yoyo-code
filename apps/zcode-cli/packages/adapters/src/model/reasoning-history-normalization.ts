import type {
  ModelInputMessage,
  ModelMessageContent,
  ModelMessageContentBlock,
  ModelReasoningContentBlock,
  ModelId,
  ModelProviderId,
} from "@zcode/contracts";
import { BUILTIN_MODEL_PROVIDER_IDS } from "@zcode/shared";
import { isBlockIndex } from "@zcode/contracts";
import { getStatusCode, unwrapRetryError } from "./failure-inspection.js";
import { hasOpenAiEncryptedReasoning } from "./transform.js";

const EMPTY_ASSISTANT_CONTENT_FALLBACK = "(no content)";
const REJECTED_REASONING_FALLBACK = "[Thinking removed]";

// 旧历史保留 builtin 身份，当前选型已迁到 account 身份；Individual/Team
// 也会使用不同 ID。只在 reasoning 回放时识别同服务的这些明确身份，不改变选型或鉴权。
// 不能复用套餐展示分组：Start/Off-Peak/API 接入不在这份签名兼容范围内。
const REASONING_PROVIDER_GROUPS: readonly (readonly string[])[] = [
  [
    "builtin:zai-coding-plan",
    BUILTIN_MODEL_PROVIDER_IDS.zaiIndividualCodingPlan,
    BUILTIN_MODEL_PROVIDER_IDS.zaiTeamCodingPlan,
  ],
  [
    "builtin:bigmodel-coding-plan",
    BUILTIN_MODEL_PROVIDER_IDS.bigmodelIndividualCodingPlan,
    BUILTIN_MODEL_PROVIDER_IDS.bigmodelTeamCodingPlan,
  ],
];

export function normalizeReasoningHistory(
  messages: ModelInputMessage[],
  targetModel?: { modelId: ModelId; providerId: ModelProviderId },
): ModelInputMessage[] {
  const compatibleHistory = removeCrossModelReasoning(messages, targetModel);
  // 有序条目的规则在跨模型过滤之后计算：先按目标模型剔除无效推理，再按到达顺序重排。
  const orderedHistory = compatibleHistory.map(applyOrderedAssistantRules);
  const withoutOrphans = removeReasoningOnlyAssistants(orderedHistory);
  const withoutTrailingReasoning = removeTrailingReasoning(withoutOrphans);
  const withoutWhitespaceOnlyAssistants = removeWhitespaceOnlyAssistants(withoutTrailingReasoning);
  const repaired = repairEmptyAssistantContent(withoutWhitespaceOnlyAssistants);
  // 标记前的历史按「修复那次的同一规则」清理，让前缀与修复那次发出的请求逐字节一致。
  // 放在结构 passes 之后，与修复重试的顺序相同。
  return removeReasoningBeforeRepairMarker(repaired);
}

/**
 * 签名修复成功后，被拒的已签名 reasoning 仍留在历史里；不清理的话下个请求会再发一遍、
 * 再被拒一次，于是每一轮都先付一次 400 加一次零延迟重试。这里把最后一个
 * `signedReasoningReset` 标记之前的消息按修复时的规则重新过滤，标记及其之后保持原样。
 */
function removeReasoningBeforeRepairMarker(
  messages: ModelInputMessage[],
): ModelInputMessage[] {
  return removeReasoningBeforeRepairMarkerWith(messages, removeRejectedReasoning);
}

function removeReasoningBeforeRepairMarkerWith(
  messages: ModelInputMessage[],
  removeRejected: (messages: ModelInputMessage[]) => ModelInputMessage[],
): ModelInputMessage[] {
  const markerIndex = messages.findLastIndex(
    (message) => message.role === "assistant" && message.signedReasoningReset === true,
  );
  if (markerIndex <= 0) return messages;
  const before = messages.slice(0, markerIndex);
  const repaired = removeRejected(before);
  return repaired === before ? messages : [...repaired, ...messages.slice(markerIndex)];
}

function removeRejectedReasoning(messages: ModelInputMessage[]): ModelInputMessage[] {
  const filtered = filterReasoningBlocks(messages, isSignedOrRedactedReasoning);
  if (filtered === messages) return messages;

  const result = filtered.slice();
  for (let index = 0; index < filtered.length; index += 1) {
    if (filtered[index] === messages[index]) continue;

    const message = filtered[index]!;
    if (message.role !== "assistant" || !Array.isArray(message.content)) continue;

    let content = message.content.filter(
      (block) => block.type !== "text" || block.text.trim().length > 0,
    );
    if (!hasToolCalls(message) && content.every((block) => block.type === "reasoning")) {
      content = [...content, { type: "text", text: REJECTED_REASONING_FALLBACK }];
    }
    result[index] = { ...message, content };
  }
  return result;
}

/**
 * 推理被服务端拒绝后的请求副本修复。
 *
 * 两条独立路径：Anthropic 的 thinking 签名被拒、OpenAI Responses 的加密推理被拒。
 * 两者都只改本次请求副本，不改 canonical history——标记落盘由调用方在成功后完成。
 */
export function repairReasoningHistoryAfterRejection(
  projectedMessages: ModelInputMessage[],
  error: unknown,
  providerKind: "anthropic" | "openai" | "openai-compatible",
): ModelInputMessage[] | undefined {
  // 调用方传入的已经是逻辑请求入口完成结构归一化后的副本。这里仅执行拒绝清理，
  // 不能再次运行结构 passes，否则会删除刚补出的 assistant 占位并改变轮次边界。
  let repaired: ModelInputMessage[];
  if (providerKind === "anthropic" && isThinkingSignatureRejection(error)) {
    repaired = removeRejectedReasoning(projectedMessages);
  } else if (providerKind === "openai" && isOpenAiEncryptedReasoningRejection(error)) {
    repaired = removeOpenAiEncryptedReasoning(projectedMessages);
  } else {
    return undefined;
  }
  return repaired === projectedMessages ? undefined : repaired;
}

/** @deprecated 保留给只走 Anthropic 的旧调用点；新代码用 repairReasoningHistoryAfterRejection。 */
export function repairReasoningHistoryAfterSignatureRejection(
  projectedMessages: ModelInputMessage[],
  error: unknown,
): ModelInputMessage[] | undefined {
  return repairReasoningHistoryAfterRejection(projectedMessages, error, "anthropic");
}

function isThinkingSignatureRejection(error: unknown): boolean {
  const unwrapped = unwrapRetryError(error);
  if (getStatusCode(unwrapped) !== 400) return false;

  // Provider 没有为该 400 提供独立错误码；这里只匹配已确认的窄化文案，
  // 避免把其他 invalid_request 误当成可修改历史并重试。
  const message = errorMessage(unwrapped).toLowerCase();
  if (message.includes("signature in thinking block")) return true;

  const namesThinkingBlock =
    message.includes("thinking block") ||
    message.includes("`thinking`") ||
    message.includes("redacted_thinking");
  const namesSignatureFailure =
    message.includes("cannot be modified") || message.includes("invalid signature");
  return namesThinkingBlock && namesSignatureFailure;
}

/**
 * Anthropic 要求 assistant 轮次里的 tool_use 出现在文本之后。
 *
 * 历史里可能因为流式到达顺序而出现「文本 → tool_use → 文本」这类排列，直接回放会让
 * provider 拒绝。这里按 blockIndex 重建顺序后执行两条规则：
 * - 规则 a：去掉纯空白文字块（前后都是思考块时保留；过滤后只剩思考块则放弃过滤）
 * - 规则 b：第一个 tool_use 之后还有非工具块时，把 tool_use 移到末尾；出现
 *   「思考 → tool_use(s) → 思考」时保持原顺序（移动 tool_use 不影响思考签名）
 *
 * 逐块 fold 而不是整批各执行一次：最后出现的思考块会把前面本该后移的工具留在原位，
 * 末尾空白也会因为后面补上的思考块而保留。
 */
function applyOrderedAssistantRules(message: ModelInputMessage): ModelInputMessage {
  if (message.role !== "assistant" || !Array.isArray(message.content)) return message;
  const items = orderedAssistantItems(message);
  if (!items) return message;
  const next = foldOrderedItems(items);
  return next.length === items.length && next.every((item, index) => item === items[index])
    ? message
    : withOrderedItems(message, next);
}

type OrderedAssistantItem =
  | { kind: "content"; block: ModelMessageContentBlock; blockIndex: number }
  | { kind: "tool"; call: NonNullable<ModelInputMessage["toolCalls"]>[number]; blockIndex: number };

function orderedAssistantItems(message: ModelInputMessage): OrderedAssistantItem[] | undefined {
  const content = Array.isArray(message.content) ? message.content : [];
  const items: OrderedAssistantItem[] = [];
  for (const block of content) {
    const blockIndex = "blockIndex" in block ? block.blockIndex : undefined;
    if (!isBlockIndex(blockIndex)) return undefined;
    items.push({ kind: "content", block, blockIndex });
  }
  for (const call of message.toolCalls ?? []) {
    if (!isBlockIndex(call.blockIndex)) return undefined;
    items.push({ kind: "tool", call, blockIndex: call.blockIndex });
  }
  return items.sort((left, right) => left.blockIndex - right.blockIndex);
}

function foldOrderedItems(items: OrderedAssistantItem[]): OrderedAssistantItem[] {
  let result: OrderedAssistantItem[] = [];
  for (const item of items) {
    result = result.length === 0 ? [item] : moveToolUsesToEnd(filterWhitespaceText([...result, item]));
  }
  return result;
}

function filterWhitespaceText(items: OrderedAssistantItem[]): OrderedAssistantItem[] {
  const filtered = items.filter((item, index) => {
    if (item.kind !== "content" || item.block.type !== "text") return true;
    if (item.block.text.length === 0 || item.block.text.trim() !== "") return true;
    return isReasoningItem(items[index - 1]) && isReasoningItem(items[index + 1]);
  });
  return filtered.some((item) => !isReasoningItem(item)) ? filtered : items;
}

function moveToolUsesToEnd(items: OrderedAssistantItem[]): OrderedAssistantItem[] {
  let seenTool = false;
  let nonToolAfterTool = false;
  let previousContentIsReasoning = false;
  let toolSincePreviousContent = false;
  for (const item of items) {
    if (item.kind === "tool") {
      seenTool = true;
      toolSincePreviousContent = true;
      continue;
    }
    if (seenTool) nonToolAfterTool = true;
    const reasoning = isReasoningItem(item);
    if (reasoning && previousContentIsReasoning && toolSincePreviousContent) return items;
    previousContentIsReasoning = reasoning;
    toolSincePreviousContent = false;
  }
  if (!nonToolAfterTool) return items;
  return [
    ...items.filter((item) => item.kind !== "tool"),
    ...items.filter((item) => item.kind === "tool"),
  ];
}

/** 按新顺序重新编号，请求投影据此产出同样的顺序。只改请求副本，不改 canonical history。 */
function withOrderedItems(
  message: ModelInputMessage,
  items: OrderedAssistantItem[],
): ModelInputMessage {
  const content: ModelMessageContentBlock[] = [];
  const toolCalls: NonNullable<ModelInputMessage["toolCalls"]> = [];
  items.forEach((item, blockIndex) => {
    if (item.kind === "content") content.push({ ...item.block, blockIndex } as ModelMessageContentBlock);
    else toolCalls.push({ ...item.call, blockIndex });
  });
  return {
    ...message,
    content,
    ...(message.toolCalls ? { toolCalls } : {}),
  };
}

function isReasoningItem(item: OrderedAssistantItem | undefined): boolean {
  return item?.kind === "content" && item.block.type === "reasoning";
}

/** 有序规则补齐占位块时要用的下一个序号。 */
function maxBlockIndex(message: ModelInputMessage): number {
  const contentIndices = Array.isArray(message.content)
    ? message.content.map((block) => ("blockIndex" in block ? (block.blockIndex ?? -1) : -1))
    : [];
  const callIndices = (message.toolCalls ?? []).map((call) => call.blockIndex ?? -1);
  return Math.max(-1, ...contentIndices, ...callIndices);
}

function removeCrossModelReasoning(
  messages: ModelInputMessage[],
  targetModel: { modelId: ModelId; providerId: ModelProviderId } | undefined,
  isModelBound: (block: ModelReasoningContentBlock) => boolean = isSignedOrRedactedReasoning,
): ModelInputMessage[] {
  if (!targetModel) return messages;

  return filterReasoningBlocks(messages, (block, message) => {
    if (!message.providerId || !message.modelId) return false;
    if (
      message.modelId === targetModel.modelId &&
      areReasoningProvidersCompatible(message.providerId, targetModel.providerId)
    ) {
      return false;
    }
    return isModelBound(block);
  });
}

/**
 * OpenAI Responses 的加密推理投影。
 *
 * 密文绑定生成它的模型与服务；换模型/Provider 后上游无法校验，沿用签名推理的同一身份规则
 * 切换后删除；修复标记之前的密文同样按修复重试的规则删除。
 * Anthropic 的其余结构归一化（占位补全、user 合并）不适用于 Responses。
 */
export function normalizeOpenAiReasoningHistory(
  messages: ModelInputMessage[],
  targetModel: { modelId: ModelId; providerId: ModelProviderId },
): ModelInputMessage[] {
  const compatibleHistory = removeCrossModelReasoning(
    messages,
    targetModel,
    hasOpenAiEncryptedReasoning,
  );
  return removeReasoningBeforeRepairMarkerWith(compatibleHistory, removeOpenAiEncryptedReasoning);
}

/** 只删带密文的块；Responses 接受没有输出项的 assistant 轮次，不需要 Anthropic 那样补占位文本。 */
function removeOpenAiEncryptedReasoning(messages: ModelInputMessage[]): ModelInputMessage[] {
  return filterReasoningBlocks(messages, hasOpenAiEncryptedReasoning);
}

/**
 * OpenAI Responses 拒绝带回的加密推理时的结构化错误码。
 *
 * 换组织 API Key、网关路由到别的上游账号、会话闲置后密文过期，上游都会拒绝；
 * Provider/模型身份不变时跨模型规则拦不住，不处理的话后续每个请求（含 compact）
 * 都会重放同一段密文并失败。
 */
const OPENAI_INVALID_ENCRYPTED_CONTENT_CODE = "invalid_encrypted_content";
// 不带 code 的兼容网关的已确认原文：先点名密文，再说明校验失败或过期。
const ENCRYPTED_CONTENT_NAMES = ["encrypted content", "encrypted_content"] as const;
const ENCRYPTED_CONTENT_REJECTION_PHRASES = ["could not be verified", "has expired"] as const;

export function isOpenAiEncryptedReasoningRejection(error: unknown): boolean {
  const unwrapped = unwrapRetryError(error);
  if (getStatusCode(unwrapped) !== 400) return false;
  const message = errorMessage(unwrapped).toLowerCase();
  return (
    message.includes(OPENAI_INVALID_ENCRYPTED_CONTENT_CODE) ||
    (ENCRYPTED_CONTENT_NAMES.some((name) => message.includes(name)) &&
      ENCRYPTED_CONTENT_REJECTION_PHRASES.some((phrase) => message.includes(phrase)))
  );
}

function areReasoningProvidersCompatible(
  source: ModelProviderId,
  target: ModelProviderId,
): boolean {
  return (
    source === target ||
    REASONING_PROVIDER_GROUPS.some((group) => group.includes(source) && group.includes(target))
  );
}

function filterReasoningBlocks(
  messages: ModelInputMessage[],
  shouldRemove: (block: ModelReasoningContentBlock, message: ModelInputMessage) => boolean,
): ModelInputMessage[] {
  let result: ModelInputMessage[] | undefined;

  for (let index = 0; index < messages.length; index += 1) {
    const message = messages[index]!;
    if (message.role !== "assistant" || !Array.isArray(message.content)) continue;

    const content = message.content.filter(
      (block) => block.type !== "reasoning" || !shouldRemove(block, message),
    );
    if (content.length === message.content.length) continue;

    result ??= messages.slice();
    // 此处只过滤 reasoning block，保留消息顺序与结构；结构修复由独立阶段处理。
    result[index] = { ...message, content };
  }

  return result ?? messages;
}

function removeReasoningOnlyAssistants(messages: ModelInputMessage[]): ModelInputMessage[] {
  const result = messages.filter((message) => {
    if (message.role !== "assistant" || hasToolCalls(message)) return true;
    if (!Array.isArray(message.content) || message.content.length === 0) return true;
    return !message.content.every((block) => block.type === "reasoning");
  });
  return result.length === messages.length ? messages : result;
}

function removeTrailingReasoning(messages: ModelInputMessage[]): ModelInputMessage[] {
  const last = messages.at(-1);
  if (last?.role !== "assistant" || !Array.isArray(last.content)) return messages;

  let end = last.content.length;
  while (end > 0 && last.content[end - 1]?.type === "reasoning") {
    end -= 1;
  }
  if (end === last.content.length) return messages;

  const result = messages.slice();
  result[result.length - 1] = {
    ...last,
    content: last.content.slice(0, end),
  };
  return result;
}

function removeWhitespaceOnlyAssistants(messages: ModelInputMessage[]): ModelInputMessage[] {
  const filtered = messages.filter((message) => {
    if (message.role !== "assistant" || hasToolCalls(message)) return true;
    if (!Array.isArray(message.content) || message.content.length === 0) return true;
    return !message.content.every(
      (block) =>
        block.type === "text" &&
        (block.text.trim().length === 0 || block.text.trim() === EMPTY_ASSISTANT_CONTENT_FALLBACK),
    );
  });
  if (filtered.length === messages.length) return messages;
  return mergeAdjacentUserMessages(filtered);
}

function repairEmptyAssistantContent(messages: ModelInputMessage[]): ModelInputMessage[] {
  let result: ModelInputMessage[] | undefined;

  for (let index = 0; index < messages.length - 1; index += 1) {
    const message = messages[index]!;
    if (
      message.role !== "assistant" ||
      !Array.isArray(message.content) ||
      message.content.length > 0 ||
      hasToolCalls(message)
    ) {
      continue;
    }

    result ??= messages.slice();
    result[index] = {
      ...message,
      content: [{ type: "text", text: EMPTY_ASSISTANT_CONTENT_FALLBACK }],
    };
  }

  return result ?? messages;
}

function mergeAdjacentUserMessages(messages: ModelInputMessage[]): ModelInputMessage[] {
  const result: ModelInputMessage[] = [];

  for (const message of messages) {
    const previous = result.at(-1);
    if (!canMergeAdjacentUserMessages(previous, message)) {
      result.push(message);
      continue;
    }

    const merged: ModelInputMessage = {
      role: "user",
      content: mergeUserContent(previous.content, message.content),
    };
    const cacheControl = message.cacheControl ?? previous.cacheControl;
    if (cacheControl) merged.cacheControl = { ...cacheControl };
    result[result.length - 1] = merged;
  }

  return result;
}

function canMergeAdjacentUserMessages(
  previous: ModelInputMessage | undefined,
  next: ModelInputMessage,
): previous is ModelInputMessage & { role: "user" } {
  if (previous?.role !== "user" || next.role !== "user") return false;
  return !isToolResultUserMessage(previous) && !isToolResultUserMessage(next);
}

function isToolResultUserMessage(message: ModelInputMessage): boolean {
  return message.role === "user" && Boolean(message.toolCallId || message.toolName);
}

function mergeUserContent(
  previous: ModelMessageContent,
  next: ModelMessageContent,
): ModelMessageContentBlock[] {
  const previousBlocks = contentAsBlocks(previous);
  const nextBlocks = contentAsBlocks(next);
  const previousLast = previousBlocks.at(-1);
  const nextFirst = nextBlocks[0];

  if (previousLast?.type === "text" && nextFirst?.type === "text") {
    previousBlocks[previousBlocks.length - 1] = {
      ...previousLast,
      text: `${previousLast.text}\n`,
    };
  }

  return [...previousBlocks, ...nextBlocks];
}

function contentAsBlocks(content: ModelMessageContent): ModelMessageContentBlock[] {
  return typeof content === "string" ? [{ type: "text", text: content }] : [...content];
}

function isSignedOrRedactedReasoning(block: ModelReasoningContentBlock): boolean {
  const anthropic = anthropicOptions(block.providerOptions);
  return (
    (typeof anthropic.signature === "string" && anthropic.signature.length > 0) ||
    typeof anthropic.redactedData === "string"
  );
}

function hasToolCalls(message: ModelInputMessage): boolean {
  return (message.toolCalls?.length ?? 0) > 0;
}

function anthropicOptions(providerOptions: unknown): Record<string, unknown> {
  if (!providerOptions || typeof providerOptions !== "object" || Array.isArray(providerOptions)) {
    return {};
  }
  const anthropic = (providerOptions as Record<string, unknown>).anthropic;
  return anthropic && typeof anthropic === "object" && !Array.isArray(anthropic)
    ? (anthropic as Record<string, unknown>)
    : {};
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "message" in error) {
    return String((error as { message?: unknown }).message ?? "");
  }
  return String(error ?? "");
}
