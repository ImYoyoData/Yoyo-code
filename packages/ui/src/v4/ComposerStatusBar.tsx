/* oxlint-disable eslint(max-lines) -- 状态胶囊复用各类详情与已有操作，保持摘要和详情使用同一数据源。 */
import {
  createContext,
  memo,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  ArrowRightIcon,
  BotIcon,
  CheckCircle2Icon,
  CircleStopIcon,
  FileDiffIcon,
  GoalIcon,
  ListChecksIcon,
  PauseIcon,
  PlayIcon,
  SquareTerminalIcon,
  WorkflowIcon,
} from "lucide-react";
import type { GitChangeSourceId, GitRepositorySummary, ZCodeTaskChangeSummary } from "@zcode/shared";
import type {
  BackgroundWorkSummary,
  GoalState,
  PlanState,
  RunningSubagentSummary,
  WorkflowRunState,
} from "@zcode/shared/zcode-protocol-v4";
import { cn } from "@/components/lib/utils.js";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover.js";
import { Button } from "@/components/ui/button.js";
import { ScrollFadeViewport } from "@/components/ui/scroll-fade-viewport.js";
import { useNowTicker } from "@/components/workflow-graph/use-now-ticker.js";
import { formatBackgroundTaskElapsedLabel } from "@/BackgroundTaskElapsedLabel.js";
import { GitActionMenu } from "@/GitActionMenu.js";
import { GitBranchSwitcher } from "@/GitBranchSwitcher.js";
import { useZCodeIntl } from "@/i18n/IntlProvider.js";
import { GitStatusRepositoryContext } from "@/hooks/useGitRepository.js";
import { canShowStopControl } from "@/v4/stoppableWork.js";
import {
  buildConversationStatusPanelModel,
  type ConversationStatusPanelModel,
  type ConversationStatusPanelRunningSubagent,
  type ConversationStatusPanelWorkflowRun,
} from "@/v4/conversationStatusPanelModel.js";

// 胶囊只共享展开身份，不复制会话状态；同一输入框一次只打开一个详情。
const StatusCapsuleContext = createContext<{
  hiddenLabels: readonly string[];
  open: string | null;
  setOpen: React.Dispatch<React.SetStateAction<string | null>>;
} | null>(null);

/**
 * 输入框下方的状态行。
 *
 * 收纳逻辑：先按完整文案量出每个胶囊所需宽度，装不下时只折叠 todo / git / activity
 * 这三类（保留图标与数字），避免显隐反复跳动。展开身份由本行拥有，保证一次只开一个详情。
 */
export function ComposerStatusRow({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState<string | null>(null);
  const row = useRef<HTMLDivElement>(null);
  const [hiddenLabels, setHiddenLabels] = useState<string[]>([]);
  useLayoutEffect(() => {
    const element = row.current;
    if (!element) return;
    // 按完整文案计算所需宽度，不用折叠后的宽度判断恢复，避免显隐反复跳动。
    const measure = () => {
      const buttons = [...element.querySelectorAll<HTMLElement>("[data-status-capsule]")];
      const sizes = buttons.map((button) => {
        const css = getComputedStyle(button);
        const title = button.querySelector("[data-capsule-label]");
        const range = document.createRange();
        if (title) range.selectNodeContents(title.firstElementChild ?? title);
        const textWidth = title ? range.getBoundingClientRect().width : 0;
        const icon = button.firstElementChild?.getBoundingClientRect().width ?? 0;
        const secondary = button.querySelector("[data-status-capsule-secondary]");
        const fixed =
          icon +
          (secondary?.getBoundingClientRect().width ?? 0) +
          parseFloat(css.paddingLeft) +
          parseFloat(css.paddingRight) +
          parseFloat(css.borderLeftWidth) +
          parseFloat(css.borderRightWidth) +
          parseFloat(css.columnGap) * (secondary ? 2 : 1);
        return {
          id: button.dataset.statusCapsule!,
          full: fixed + textWidth,
          max: parseFloat(css.maxWidth),
        };
      });
      const total =
        sizes.reduce((sum, item) => sum + Math.min(item.full, item.max), 0) +
        Math.max(0, sizes.length - 1) * parseFloat(getComputedStyle(element).columnGap);
      const next = sizes
        .filter(
          (item) =>
            ["todo", "git", "activity"].includes(item.id) &&
            (total > element.clientWidth + 0.5 || item.full > item.max + 0.5),
        )
        .map((item) => item.id);
      setHiddenLabels((previous) => (previous.join() === next.join() ? previous : next));
      buttons.forEach((button) => resize.observe(button));
    };
    const resize = new ResizeObserver(measure);
    resize.observe(element);
    const mutation = new MutationObserver(measure);
    mutation.observe(element, { childList: true, characterData: true, subtree: true });
    measure();
    return () => {
      resize.disconnect();
      mutation.disconnect();
    };
  }, []);
  const value = useMemo(() => ({ open, setOpen, hiddenLabels }), [open, hiddenLabels]);
  return (
    <StatusCapsuleContext.Provider value={value}>
      <div className="@container min-w-0 max-w-full px-3">
        <div
          ref={row}
          data-testid="composer-status-row"
          // 与输入框底部 pb-4、滚动按钮 mb-4 对齐；不叠加顶部 padding。
          className="flex min-w-0 max-w-full items-center justify-center gap-2 pb-4 empty:hidden @max-[640px]:gap-1"
        >
          {children}
        </div>
      </div>
    </StatusCapsuleContext.Provider>
  );
}

function StatusCapsuleTitle({ title }: { title: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [overflow, setOverflow] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    // Goal 标题保留溢出淡出；其他胶囊由状态栏统一决定折叠。
    const measure = () => setOverflow(element.scrollWidth > element.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [title]);
  return (
    <span
      ref={ref}
      className={cn(
        "block min-w-0 overflow-hidden whitespace-nowrap",
        overflow && "[mask-image:linear-gradient(to_right,black_calc(100%_-_1rem),transparent)]",
      )}
    >
      {title}
    </span>
  );
}

export function StatusCapsule({
  id,
  label,
  secondary,
  icon,
  children,
  tone,
  dataAttributes,
}: {
  id: string;
  label: ReactNode;
  secondary?: ReactNode;
  icon: ReactNode;
  children: ReactNode;
  tone?: "warning" | "destructive";
  dataAttributes?: Record<`data-${string}`, string | number | undefined>;
}) {
  const shared = useContext(StatusCapsuleContext);
  const hideLabel = shared?.hiddenLabels.includes(id) ?? false;
  const [localOpen, setLocalOpen] = useState(false);
  const setSharedOpen = shared?.setOpen;
  useEffect(
    () => () => {
      // 状态消失时清除展开身份，避免同类状态再次出现时自动展开。
      setSharedOpen?.((current) => (current === id ? null : current));
    },
    [id, setSharedOpen],
  );
  const open = shared ? shared.open === id : localOpen;
  return (
    <Popover
      open={open}
      onOpenChange={(next) => (shared ? shared.setOpen(next ? id : null) : setLocalOpen(next))}
    >
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          data-status-capsule={id}
          {...dataAttributes}
          aria-label={hideLabel && typeof label === "string" ? label : undefined}
          className={cn(
            "relative grid h-8 min-w-min max-w-64 shrink gap-1.5 rounded-full border-[0.5px] border-input-border bg-input bg-clip-border pl-2 pr-2.5 text-ui-base shadow-sm @max-[640px]:gap-1",
            // flex 的 min-w-0 会把外框缩得比固定图标与数字更窄；Grid 最小列宽保护这些槽位。
            hideLabel
              ? "grid-cols-[auto_auto] shrink-0"
              : secondary != null
                ? "grid-cols-[auto_minmax(0,1fr)_auto]"
                : "grid-cols-[auto_minmax(0,1fr)]",
            tone === "warning" && "text-warning",
            tone === "destructive" && "text-destructive",
          )}
        >
          <span
            className={cn(
              "flex h-4 shrink-0 items-center justify-center",
              id === "activity" ? "min-w-4" : "w-4",
            )}
          >
            {icon}
          </span>
          <span
            data-capsule-label
            className={cn(
              "min-w-0 text-ui-base",
              hideLabel
                ? "pointer-events-none invisible absolute w-max whitespace-nowrap"
                : "overflow-hidden",
            )}
          >
            {typeof label === "string" ? <StatusCapsuleTitle title={label} /> : label}
          </span>
          {secondary != null ? (
            <span
              data-status-capsule-secondary
              className="flex shrink-0 items-center gap-1 text-ui-sm text-foreground-subtle tabular-nums"
            >
              {secondary}
            </span>
          ) : null}
        </Button>
      </PopoverTrigger>
      {open ? (
        <PopoverContent
          side="top"
          align="center"
          collisionPadding={12}
          data-status-capsule-content={id}
          className={cn(
            "composer-status-popover w-80 max-w-[calc(100vw-1.5rem)] max-h-[min(60dvh,var(--radix-popover-content-available-height))] overflow-y-auto rounded-xl p-2",
            // 操作区分隔线已提供间距，避免叠加共享浮层的 gap-4。
            (id === "git" || id === "activity") && "gap-0",
          )}
        >
          {children}
        </PopoverContent>
      ) : null}
    </Popover>
  );
}

function formatDuration(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
  return `${seconds}s`;
}

export interface ComposerStatusBarProps {
  workspacePath: string;
  /** Git 操作目录；worktree 任务是会话 cwd，缺省为 workspacePath。 */
  gitCwd?: string;
  workspaceIdentity?: string;
  gitSummary?: GitRepositorySummary | null;
  gitDirtyFileCount?: number;
  gitWorktreeReviewSourceId?: GitChangeSourceId | null;
  gitWorktreeChangeSummary?: { added: number; removed: number } | null;
  activeTaskChangeSummary?: ZCodeTaskChangeSummary | null;
  goal?: GoalState | null;
  plan?: PlanState | null;
  backgroundWorks?: readonly BackgroundWorkSummary[];
  runningSubagents?: readonly RunningSubagentSummary[];
  workflowRuns?: readonly WorkflowRunState[];
  /** runtime 不在线时计时停在断开前。 */
  timersPaused?: boolean;
  onRefreshGit?: () => void;
  onOpenGitReview?: (sourceId?: GitChangeSourceId) => void;
  onPauseGoal?: () => void;
  onResumeGoal?: () => void;
  onOpenBackgroundBash?: (work: BackgroundWorkSummary) => void;
  onCancelBackgroundWork?: (workId: string) => void;
  onOpenWorkflowRun?: (run: ConversationStatusPanelWorkflowRun) => void;
  /** 打开子代理会话（右侧子标签）；缺省时不渲染入口。 */
  onOpenSubagentSession?: (agent: ConversationStatusPanelRunningSubagent) => void;
}

const EMPTY_BACKGROUND_WORKS: readonly BackgroundWorkSummary[] = [];

/**
 * 输入框下方的状态胶囊行：目标、计划进度、Git 改动、正在运行的后台活动。
 *
 * 数据全由宿主传入，组件不读会话状态，因此同一份实现也能用于只读分享视图。
 * 模型层与状态面板共用 `buildConversationStatusPanelModel`，摘要与详情不会各算一遍。
 */
function ComposerStatusBarImpl({
  workspacePath,
  gitCwd,
  workspaceIdentity,
  gitSummary,
  gitDirtyFileCount = 0,
  gitWorktreeReviewSourceId,
  gitWorktreeChangeSummary,
  activeTaskChangeSummary,
  goal,
  plan,
  backgroundWorks = EMPTY_BACKGROUND_WORKS,
  runningSubagents,
  workflowRuns,
  timersPaused,
  onRefreshGit,
  onOpenGitReview,
  onPauseGoal,
  onResumeGoal,
  onOpenBackgroundBash,
  onCancelBackgroundWork,
  onOpenWorkflowRun,
  onOpenSubagentSession,
}: ComposerStatusBarProps) {
  const { intl } = useZCodeIntl();
  const capsuleContext = useContext(StatusCapsuleContext);
  // 子会话标签切换只隐藏内容，不会卸载；导航前关闭 Portal，避免失去锚点。
  const closeOnNavigate = useCallback(
    <Args extends unknown[]>(action: ((...args: Args) => void) | undefined) =>
      action
        ? (...args: Args) => {
            capsuleContext?.setOpen(null);
            action(...args);
          }
        : undefined,
    [capsuleContext],
  );

  const model = useMemo(
    () =>
      buildConversationStatusPanelModel({
        isOfficeMode: false,
        gitSummary,
        gitDirtyFileCount,
        gitWorktreeChangeSummary,
        goal,
        workspacePath,
        plan,
        backgroundWorks,
        runningSubagents,
        workflowRuns,
      }),
    [backgroundWorks, gitDirtyFileCount, gitSummary, gitWorktreeChangeSummary, goal, plan, runningSubagents, workspacePath, workflowRuns],
  );

  const runningBash = model.runningBashWorks;
  const runningRuns = model.runningWorkflowRuns;
  const runningAgents = model.runningSubagentWorks;
  const activityCount = runningBash.length + runningRuns.length + runningAgents.length;
  const now = useNowTicker(!timersPaused && activityCount > 0);

  const canGit = Boolean(
    gitSummary?.isRepository &&
      (gitDirtyFileCount > 0 || (gitWorktreeChangeSummary?.added ?? 0) > 0),
  );
  const todoStatus = model.plan?.items.some((item) => item.status === "inProgress")
    ? "running"
    : model.plan && model.plan.completedCount === model.plan.totalCount
      ? "completed"
      : "pending";

  return (
    <>
      {model.goal ? (
        <GoalCapsule model={model} now={now} onPauseGoal={onPauseGoal} onResumeGoal={onResumeGoal} />
      ) : null}
      {model.plan?.totalCount ? (
        <StatusCapsule
          id="todo"
          icon={
            model.plan.completedCount === model.plan.totalCount ? (
              <CheckCircle2Icon className="size-4 text-success" />
            ) : (
              <ListChecksIcon className="size-4" />
            )
          }
          label={intl.formatMessage({ id: "chat.capsule.todo." + todoStatus })}
          secondary={`${model.plan.completedCount}/${model.plan.totalCount}`}
        >
          <TodoCapsuleContent model={model} />
        </StatusCapsule>
      ) : null}
      {canGit && gitSummary ? (
        <GitCapsule
          workspacePath={gitCwd ?? workspacePath}
          workspaceIdentity={workspaceIdentity}
          gitSummary={gitSummary}
          gitDirtyFileCount={gitDirtyFileCount}
          gitWorktreeReviewSourceId={gitWorktreeReviewSourceId}
          gitWorktreeChangeSummary={gitWorktreeChangeSummary}
          activeTaskChangeSummary={activeTaskChangeSummary}
          onRefreshGit={onRefreshGit}
          onOpenGitReview={closeOnNavigate(onOpenGitReview)}
        />
      ) : null}
      {activityCount > 0 ? (
        <StatusCapsule
          id="activity"
          label={intl.formatMessage({ id: "chat.capsule.activity.running" })}
          icon={<SquareTerminalIcon className="size-4" />}
          secondary={String(activityCount)}
          dataAttributes={{
            "data-background-bash-count": runningBash.length,
            "data-background-workflow-count": runningRuns.length,
            "data-background-total-count": activityCount,
          }}
        >
          <ScrollFadeViewport className="-mx-2 max-h-64 flex-none overscroll-y-contain px-2">
            {runningBash.map((work) => (
              <div key={work.workId} className="flex items-center gap-2 rounded-lg p-2 text-ui-base">
                <SquareTerminalIcon className="size-4 shrink-0" />
                <span className="min-w-0 flex-1 truncate" title={work.title}>
                  {work.title}
                </span>
                {work.startedAt ? (
                  <span className="shrink-0 text-ui-sm text-foreground-subtle tabular-nums">
                    {formatBackgroundTaskElapsedLabel(now - work.startedAt, intl.formatMessage)}
                  </span>
                ) : null}
                {onOpenBackgroundBash ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="size-7 shrink-0 p-0"
                    aria-label={work.title}
                    onClick={() => onOpenBackgroundBash(work)}
                  >
                    <ArrowRightIcon className="size-3.5" />
                  </Button>
                ) : null}
                {canShowStopControl(
                  { controlWorkId: work.workId, cancellable: work.cancellable },
                  Boolean(onCancelBackgroundWork),
                ) ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="size-7 shrink-0 p-0 text-destructive"
                    aria-label={intl.formatMessage({ id: "chat.statusPanel.cancel" })}
                    onClick={() => onCancelBackgroundWork!(work.workId)}
                  >
                    <CircleStopIcon className="size-3.5" />
                  </Button>
                ) : null}
              </div>
            ))}
            {runningRuns.map((run) => {
              const displayName =
                run.title && run.title !== run.runId
                  ? run.title
                  : intl.formatMessage({ id: "chat.statusPanel.workflows" });
              return (
                <div key={run.runId} className="flex items-center gap-2 rounded-lg p-2 text-ui-base">
                  <WorkflowIcon className="size-4 shrink-0" />
                  <span className="min-w-0 flex-1 truncate" title={displayName}>
                    {displayName}
                  </span>
                  {run.startedAt ? (
                    <span className="shrink-0 text-ui-sm text-foreground-subtle tabular-nums">
                      {formatBackgroundTaskElapsedLabel(now - run.startedAt, intl.formatMessage)}
                    </span>
                  ) : null}
                  {onOpenWorkflowRun ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="size-7 shrink-0 p-0"
                      aria-label={displayName}
                      onClick={closeOnNavigate(() => onOpenWorkflowRun(run))}
                    >
                      <ArrowRightIcon className="size-3.5" />
                    </Button>
                  ) : null}
                  {canShowStopControl(
                    { controlWorkId: run.workId, cancellable: run.cancellable },
                    Boolean(onCancelBackgroundWork),
                  ) ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="size-7 shrink-0 p-0 text-destructive"
                      aria-label={intl.formatMessage({ id: "chat.statusPanel.cancel" })}
                      onClick={() => onCancelBackgroundWork!(run.workId!)}
                    >
                      <CircleStopIcon className="size-3.5" />
                    </Button>
                  ) : null}
                </div>
              );
            })}
            {runningAgents.map((agent) => (
              <div
                key={agent.childSessionId}
                className="flex items-center gap-2 rounded-lg p-2 text-ui-base"
              >
                <BotIcon className="size-4 shrink-0" />
                <span className="min-w-0 flex-1 truncate" title={agent.title}>
                  {agent.title}
                </span>
                {agent.status === "blocked" ? (
                  <span className="shrink-0 text-ui-sm text-warning">
                    {intl.formatMessage({ id: "chat.statusPanel.agents" })}
                  </span>
                ) : null}
                {agent.startedAt ? (
                  <span className="shrink-0 text-ui-sm text-foreground-subtle tabular-nums">
                    {formatBackgroundTaskElapsedLabel(now - agent.startedAt, intl.formatMessage)}
                  </span>
                ) : null}
                {onOpenSubagentSession ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="size-7 shrink-0 p-0"
                    aria-label={agent.title}
                    onClick={closeOnNavigate(() => onOpenSubagentSession(agent))}
                  >
                    <ArrowRightIcon className="size-3.5" />
                  </Button>
                ) : null}
                {canShowStopControl(
                  { controlWorkId: agent.controlWorkId, cancellable: agent.cancellable },
                  Boolean(onCancelBackgroundWork),
                ) ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="size-7 shrink-0 p-0 text-destructive"
                    aria-label={intl.formatMessage({ id: "chat.statusPanel.cancel" })}
                    onClick={() => onCancelBackgroundWork!(agent.controlWorkId!)}
                  >
                    <CircleStopIcon className="size-3.5" />
                  </Button>
                ) : null}
              </div>
            ))}
          </ScrollFadeViewport>
        </StatusCapsule>
      ) : null}
    </>
  );
}

function GoalCapsule({
  model,
  now,
  onPauseGoal,
  onResumeGoal,
}: {
  model: ConversationStatusPanelModel;
  now: number;
  onPauseGoal?: () => void;
  onResumeGoal?: () => void;
}) {
  const { intl } = useZCodeIntl();
  const goal = model.goal!;
  const active = goal.status === "active";
  return (
    <StatusCapsule
      id="goal"
      icon={
        goal.status === "verified" ? (
          <CheckCircle2Icon className="size-4 text-success" />
        ) : (
          <GoalIcon className="size-4" />
        )
      }
      label={goal.summaryTitle || goal.objective}
      secondary={
        goal.status !== "verified"
          ? active
            ? formatDuration(
                goal.activeRunStartedAtMs ? (now - goal.activeRunStartedAtMs) / 1000 : 0,
              )
            : intl.formatMessage({ id: `chat.capsule.goal.${goal.status}` })
          : undefined
      }
    >
      <div className="flex flex-col gap-2 p-2">
        <p className="text-ui-base text-foreground">{goal.objective}</p>
        <div className="flex justify-end gap-1">
          {active && onPauseGoal ? (
            <Button size="sm" variant="ghost" className="h-7 px-2" onClick={onPauseGoal}>
              <PauseIcon className="mr-1 size-3.5" />
              {intl.formatMessage({ id: "chat.capsule.goal.paused" })}
            </Button>
          ) : null}
          {!active && onResumeGoal ? (
            <Button size="sm" variant="ghost" className="h-7 px-2" onClick={onResumeGoal}>
              <PlayIcon className="mr-1 size-3.5" />
              {intl.formatMessage({ id: "chat.capsule.goal.verifying" })}
            </Button>
          ) : null}
        </div>
      </div>
    </StatusCapsule>
  );
}

function TodoCapsuleContent({ model }: { model: ConversationStatusPanelModel }) {
  const plan = model.plan!;
  return (
    <ScrollFadeViewport className="-mx-2 max-h-64 flex-none overscroll-y-contain px-2">
      {plan.items.map((item, index) => (
        <div
          key={`${index}:${item.content}`}
          className="flex items-start gap-2 rounded-lg p-2 text-ui-base"
        >
          <span
            aria-hidden="true"
            className={cn(
              "mt-0.5 size-3.5 shrink-0 rounded-full border",
              item.status === "completed"
                ? "border-success bg-success"
                : item.status === "inProgress"
                  ? "border-warning bg-warning/30"
                  : "border-border",
            )}
          />
          <span
            className={cn(
              "min-w-0 flex-1",
              item.status === "completed" && "text-foreground-subtle line-through",
            )}
          >
            {item.content}
          </span>
        </div>
      ))}
      <div className="px-2 py-1 text-ui-sm text-foreground-subtle">
        {plan.completedCount}/{plan.totalCount}
      </div>
    </ScrollFadeViewport>
  );
}

function GitCapsule({
  workspacePath,
  workspaceIdentity,
  gitSummary,
  gitDirtyFileCount,
  gitWorktreeReviewSourceId,
  gitWorktreeChangeSummary,
  activeTaskChangeSummary,
  onRefreshGit,
  onOpenGitReview,
}: {
  workspacePath: string;
  workspaceIdentity?: string;
  gitSummary: GitRepositorySummary;
  gitDirtyFileCount: number;
  gitWorktreeReviewSourceId?: GitChangeSourceId | null;
  gitWorktreeChangeSummary?: { added: number; removed: number } | null;
  activeTaskChangeSummary?: ZCodeTaskChangeSummary | null;
  onRefreshGit?: () => void;
  onOpenGitReview?: (sourceId?: GitChangeSourceId) => void;
}) {
  const { intl } = useZCodeIntl();
  const repository = useContext(GitStatusRepositoryContext);
  // 只有同一仓库才复用明细，避免 worktree/workspace 切换后列出别的仓库的文件。
  const gitData = repository?.workspacePath === workspacePath ? repository : null;
  const changes = gitData
    ? (["unstaged", "staged"] as const).flatMap((source) =>
        (gitData.state.datasets[source]?.sections ?? []).flatMap((section) =>
          section.changes.map((change) => ({ change, source })),
        ),
      )
    : [];
  return (
    <StatusCapsule
      id="git"
      icon={<FileDiffIcon className="size-4" />}
      label={intl.formatMessage({ id: "chat.capsule.files" }, { count: gitDirtyFileCount })}
      secondary={
        <>
          <span className="text-diff-added">+{gitWorktreeChangeSummary?.added ?? 0}</span>
          <span className="text-diff-removed">−{gitWorktreeChangeSummary?.removed ?? 0}</span>
        </>
      }
    >
      {changes.length > 0 ? (
        <ScrollFadeViewport
          data-testid="status-git-files"
          className="-mx-2 max-h-64 flex-none overscroll-y-contain px-2"
        >
          {changes.map(({ change, source }) => {
            const detail =
              change.added + change.removed > 0
                ? `+${change.added} -${change.removed}`
                : intl.formatMessage({ id: "chat.capsule.fileChanged" });
            return (
              <button
                key={`${source}:${change.path}`}
                type="button"
                // 单个文件的审阅跳转由宿主未提供，这里点击等同「查看全部变更」，
                // 不伪造只支持 sourceId 的入口签名。
                title={`${change.path} · ${intl.formatMessage({ id: `chat.capsule.${source}` })}`}
                aria-label={`${change.path} ${intl.formatMessage({ id: `chat.capsule.${source}` })} ${detail}`}
                className="flex w-full items-center gap-2 rounded-lg p-2 text-left text-ui-base hover:bg-hover disabled:cursor-default disabled:opacity-60"
                disabled={!onOpenGitReview}
                onClick={() => onOpenGitReview?.(gitWorktreeReviewSourceId ?? undefined)}
              >
                <span className="min-w-0 flex-1 truncate">{change.path}</span>
                {change.added + change.removed > 0 ? (
                  <span className="shrink-0 tabular-nums">
                    <span className="text-diff-added">+{change.added}</span>{" "}
                    <span className="text-diff-removed">-{change.removed}</span>
                  </span>
                ) : null}
              </button>
            );
          })}
        </ScrollFadeViewport>
      ) : null}
      {changes.length > 0 ? (
        <div aria-hidden="true" className="my-1 border-t-[0.5px] border-border/50" />
      ) : null}
      <Button
        data-testid="status-git-view-all"
        variant="ghost"
        className="h-8 w-full justify-start gap-2 rounded-lg border-0 px-2 text-left text-ui-base"
        disabled={!onOpenGitReview}
        onClick={() => onOpenGitReview?.(gitWorktreeReviewSourceId ?? undefined)}
      >
        <FileDiffIcon className="size-4" />
        <span className="min-w-0 flex-1 text-left">
          {intl.formatMessage({ id: "chat.statusPanel.viewAllChanges" })}
        </span>
        <span className="shrink-0 text-ui-sm text-foreground-subtle">{gitDirtyFileCount}</span>
      </Button>
      {onRefreshGit ? (
        <div data-testid="status-git-current-branch">
          <GitBranchSwitcher
            workspacePath={workspacePath}
            gitSummary={gitSummary}
            dirtyFileCount={gitDirtyFileCount}
            onRefreshGit={onRefreshGit}
            className="min-w-0 w-full p-0"
            triggerClassName="h-8 w-full justify-start gap-2 rounded-lg border-0 px-2 text-left text-ui-base [&_svg]:shrink-0 [&>span]:max-w-full"
          />
        </div>
      ) : null}
      {onRefreshGit ? (
        <GitActionMenu
          workspacePath={workspacePath}
          workspaceIdentity={workspaceIdentity}
          gitSummary={gitSummary}
          activeTaskChangeSummary={activeTaskChangeSummary ?? null}
          onRefreshGit={onRefreshGit}
          triggerLayout="status-row"
        />
      ) : null}
    </StatusCapsule>
  );
}

export const ComposerStatusBar = memo(ComposerStatusBarImpl);
