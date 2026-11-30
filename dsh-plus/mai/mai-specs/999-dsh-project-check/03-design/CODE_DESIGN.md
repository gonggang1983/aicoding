# 供评审的代码设计

[返回技术方案](TECH_DESIGN.md) · [第 4 步评审](../04-design-review/design_review.md)

第 4 步收缩修订：用户已确认首版只返回 Markdown/JSON，不提供文件导出。移除原 E/F 导出拒绝分支、专用 Service 与原生能力契约；R-01/G-03 因范围变更不再适用于首版，不是技术修复。R-02 脱敏顺序修订保留。

A～E 为保留的核心契约示意，实际模块已有实现，片段不是源码逐行快照或测试证据；主文 §6 的保守整字段遮蔽优先于 D 中精细区间候选算法。本轮 F～H 经第 4 步 DR-01/02 文档修订与自复评，仍为拟实施设计，未写入生产源码、未编译或测试。内部函数名不冒充 DSH 导出，已有生命周期竞态修复以实际源码为准；不据此回退组合取消信号和 await 后状态检查。

## A. 类型与状态不变量

```typescript src/types.ts
export type TaskStatus = 'passed' | 'failed' | 'not_run' | 'unknown';
export type Overall = 'passed' | 'failed' | 'inconclusive';
export interface TaskResult {
  id: string; selected: boolean; status: TaskStatus; reason: string;
  startedAt: string | null; endedAt: string | null;
  durationMs: number | null; exitCode: number | null;
  stdout: string; stderr: string; truncated: boolean;
}
export interface ExitEvidence {
  started: 'no' | 'possible' | 'yes'; rangeEmpty: boolean;
  outcomeKnown: boolean; exitCode: number | null;
  cause: 'normal' | 'timeout' | 'cancel' | 'channel_lost';
}
```

Plan 私有字段及 PublicPlan 详见主文 §2.1，不重复维护完整报告 schema。运行状态机：ready→awaiting_approval→running→settling→finished；拒绝从 awaiting_approval 直接进入 finished；running 的取消进入 settling，不把终止请求当确认退出。Plan 从 fresh→consumed 单向转换，owner/digest/expiry 不可由模型替换。

```typescript src/report.ts
export function overall(tasks: readonly TaskResult[], complete: boolean): Overall {
  const selected = tasks.filter(t => t.selected);
  if (selected.some(t => t.status === 'failed')) return 'failed';
  if (!complete || selected.length === 0) return 'inconclusive';
  return selected.every(t => t.status === 'passed') ? 'passed' : 'inconclusive';
}
```

Review：complete 只表示必要任务执行证据齐全；Git 不可用、输出截断不应错误置为缺执行证据。未选项不参与总体成功证明。

## B. 审批与串行调度

```typescript src/coordinator.ts
async function approvedRun(publicPlan: PublicPlan, exec: Execution) {
  const plan = plans.consumeMatching(publicPlan, exec.agent.session);
  const release = locks.tryAcquire(plan.projectKey);
  if (!release) return busyReport(plan);
  try {
    const outcome = await host.ask(plan.safeApprovalView, exec);
    if (outcome !== 'allowed-once') return deniedReport(plan, outcome);
    return await schedule(plan, exec);
  } finally { release(); }
}
```

consumeMatching 原子校验 owner、TTL、完整公共快照和 digest，移除计划；故 busy 时本次计划也消费，用户重新预览，不能复用已问过的授权。host.ask 必须调用 ctx.approval.request，传 agent、toolName、callId、signal 及可读安全计划 reason；异常转换为拒绝证据，原始异常不输出。exec.signal 已中止时保持 AbortError；outer finally 缓存证据后传播，不能返回假成功。

```typescript src/coordinator.ts
async function schedule(plan: FrozenPlan, exec: Execution) {
  const results = initialNotRunResults(plan);
  try {
    for (const task of plan.selectedInConfigOrder) {
      if (exec.signal.aborted || disposed) break;
      if (!await host.matchesSnapshotAndPolicy(plan)) {
        markRemaining(results, 'PLAN_CHANGED'); break;
      }
      const result = await runner.run(task, plan, exec.signal);
      replaceTaskResult(results, result);
      if (result.status === 'unknown') break;
    }
  } finally { cacheSafePartial(plan, results); }
  exec.signal.throwIfAborted();
  return finalReport(plan, results);
}
```

initialNotRunResults 对未选设 NOT_SELECTED，对已选设 NOT_STARTED；取消时 cacheSafePartial 将尚未启动的已选项标 CANCELLED_QUEUED，卸载同理；执行中项由 runner 给出真实终态。普通 failed 继续、unknown 停止；没有自动重试。runner 的任务 deadline 不直接 abort 外层 exec.signal，否则单项超时会错误取消全部任务。cacheSafePartial 只保存脱敏投影；安全处理失败则整段隐藏，不能绕过脱敏保存。

## C. 执行与终态优先级

```typescript src/runner.ts
function classify(e: ExitEvidence): TaskStatus {
  if (e.started === 'no') return 'not_run';
  if (!e.rangeEmpty || e.cause === 'channel_lost') return 'unknown';
  if (e.started === 'yes' && (e.cause === 'timeout' || e.cause === 'cancel')) return 'failed';
  if (e.started !== 'yes' || !e.outcomeKnown) return 'unknown';
  if (e.exitCode === 0) return 'passed';
  return 'failed';
}
```

正常信号退出的 exitCode=null 是已知异常终态，故 failed；不能将 null 变成 0。已证明启动且 timeout/cancel + rangeEmpty 足够判定失败，outcomeKnown 只对 normal 必需；只有 possible 启动证据时仍 unknown。Review 须核对是否真有启动证据，不依赖 done 的竞态顺序。

执行算法（伪代码，逐分支契约）：

1. 已取消/缺依赖/沙箱准备失败，且尚未 spawn：started=no，not_run。
2. 固定 argv 经过策略及 confine，spawn 返回句柄后 started=possible；仅获得可靠启动证据才 yes。同步异常明确在创建前则 no；不清楚是否启动的故障 possible。
3. 同时持续排空两流，观察 done、waitForExit、deadline 和用户取消；事件由单一 reducer 顺序处理，首次已确认的终态与取消/超时谁先被记录决定 cause。记录终态后晚到取消不反转历史 passed；终态确认前取消胜出即 failed（前提范围已空）。
4. deadline/cancel 或通道丢失：handle.terminate()，使用独立 5 秒确认信号 await waitForExit。确认失败/抛错/超时均 unknown；取消 run 时不再调度下一项。单项 timeout 在范围空后可以继续。
5. direct done 成功但范围非空：继续等待到 deadline，不把根退出当全结束。pipe 错误标 outputIncomplete，不打印原始异常；若退出证据仍完整，保留真实任务结论并披露输出缺口。
6. done reject 后始终尝试 terminate/确认范围；不是明确启动前失败就 unknown，即使范围后来为空也不能猜测退出码。清理定时器/监听器，不将 finally 当终态。

Review：Windows Job 可管理范围不涵盖所有 breakaway，必须报告 provider 限制；不得宣称杀死机器上一切后代。runner 不使用宿主默认 collect 模式以免秘密进入 spill。

## D. 有界输出与安全出口

```typescript src/redact.ts
function retainPrefix(state: Capture, stream: 'stdout' | 'stderr', bytes: Uint8Array) {
  const remaining = Math.max(0, 65536 - state.retainedBytes);
  const kept = bytes.subarray(0, remaining);
  state.appendPrivate(stream, kept);
  state.retainedBytes += kept.byteLength;
  if (kept.byteLength < bytes.byteLength) state.truncated = true;
  // 调用方仍持续消费两流，不对丢弃部分落盘或打印。
}
```

appendPrivate 只留有界原始前缀；结束前不向模型/日志暴露。安全投影顺序：UTF-8 增量解码（不改 CRLF/控制字符）→在完整保留缓冲上标记所有用户字面值匹配区间及预算尾部可疑前缀（重叠区间取并集）→与不完整记录隐藏区间合并并遮蔽→控制字符规范化→已知凭据规则与最终安全检查→Markdown 专用转义。不得先改变文本再匹配未经相同变换的敏感字面值；不能通过删段拼接出新的秘密。所有规范化后的出口也须核对受保护字面值及其展示变体，无法确定则隐藏整字段，不采用脱敏异常时返回原文的回退。JSON 保持规范安全文本，Markdown 从 JSON 生成。非法 UTF-8 或不能判断安全的片段整段隐藏。

不完整尾段不能简单先删再假定凭据完整；跨 chunk/换行的用户字面值在完整保留缓冲上匹配，字面值恰跨预算边界的可疑前缀隐藏。规则不具备全秘密检测保证，报告必须保留局限提示。路径/参数/错误消息也经过安全投影，schema value、render 和会话内报告缓存都不得绕过。脱敏内部异常只返回固定错误码与隐藏标记。

## E. 会话报告与最小装配

1. discover/run 输出脱敏后的规范 JSON，Markdown 从同一结果生成，不能分别重新计算状态。
2. report 仅按 runId 读取当前会话安全内存缓存；校验 owner、TTL 和条数限制。不存在、过期或重启后明确 unavailable，不重新执行任务，不读取其他会话。
3. 不注册导出工具，不接受目标文件名/报告目录/写盘开关，不生成报告或暂存文件。工具根拒绝未知字段；不保留 capability 探测、导出审批、createdPaths 或导出错误占位分支。
4. 不实现 export.ts、host-export-contract.ts 或报告专用 Service。旧导出研究仅见 [历史附录](G03_EXPORT_CAPABILITY.md)，不是首版依赖。

安装/卸载沿用官方 apply/defineTool，运行相关服务由生命周期子注入装配；仅 tools/fs 也可发现。不要求后台 jobs 或新原生扩展。已有编译/局部集成证据不替代完整宿主验收。

## F. 精确环境契约与消费点（本轮拟修改）

对应主文 §7.2、AC-15。将生产硬编码集中到纯模块，不增加部署者覆盖版本门槛的配置；版本为代码审查的变更，不是模型输入。

```typescript src/toolchain.ts
export const executionVersions = Object.freeze({ node: '24.18.0', npm: '11.16.0' });
export function nodeMatches(version: string): boolean {
  return version === `v${executionVersions.node}`;
}
export function npmMatches(value: unknown): boolean {
  return value !== null && typeof value === 'object'
    && Object.getOwnPropertyDescriptor(value, 'name')?.value === 'npm'
    && Object.getOwnPropertyDescriptor(value, 'version')?.value === executionVersions.npm;
}
```

`RuntimeHost.snapshot` 用 nodeMatches 替换 process.version 常量判断，仍同时要求 ownNode 存在、targetKey 匹配及普通文件；npmMatches 替换 npm name/version 判断，保留 trusted read/hash/stat/plan fingerprint。不向 snapshot 注入“测试版本”覆盖生产 process。`config.ts` 复用 npm 常量但保留 packageManager 完整语法与 integrity 后缀处理，不能将精确字符串比较误用到 npm@版本+sha 声明。

```javascript tests/toolchain.test.mjs
// engines、lockRoot、executionVersions 均来自本次夹具读入的真实文件/编译模块。
assert.equal(engines.node, executionVersions.node);
assert.equal(engines.npm, executionVersions.npm);
assert.deepEqual(lockRoot.engines, engines);
assert.equal(nodeMatches('v24.18.0'), true);
assert.equal(nodeMatches('v24.18.1'), false);
assert.equal(npmMatches({ name: 'npm', version: '11.16.0' }), true);
assert.equal(npmMatches({ name: 'npm', version: '11.16.1' }), false);
assert.equal(npmMatches({ name: 'other', version: '11.16.0' }), false);
```

预检脚本由部署者显式调用，不导入 dist 或宿主服务；版本取 package engines，生产纯模块与 engines 的一致性由上例及端到端回归保证。输入仅 `--npm-cli <绝对路径>`；参数重复、未知、缺值、相对路径均错误。Node 不匹配先失败且不探测 npm 路径。路径次序为：realpath(显式可信 CLI 输入) → lstat(规范 CLI) → 从规范 CLI dirname/../package.json 得到元数据路径 → lstat(元数据路径) → 有界稳定读取两文件。允许可信 CLI 输入经可解析链接到普通文件；拒绝悬空链接、目录、package.json 自身为链接、读取前后身份/大小/时间变化、超过 1 MiB、非法 UTF-8/JSON 或 npm 名称/版本不符，统一安全错误码并 exitCode=1。不先 realpath 元数据路径来绕过其 lstat 拒绝，不按输入别名的 dirname 读取别的包。脚本不 spawn、不写盘、不打印异常 cause，不把检查结果当可信来源证明。CLI 普通文件与 metadata 读取细节沿用主文契约，部署脚本用 node:fs，运行期仍只能用 ctx.fs。

新增预检正负例：普通 CLI 与其可信别名指向同一规范文件时，版本结果一致；别名目录伪造 package.json 不得影响结果；悬空 CLI、metadata 链接、目录、错误包名/版本、超限和变化均安全失败。别名无法创建记录该子项受阻，不把项目配置链接逃逸样例更改为允许。上述是将来的测试要求，未在本轮运行。

Review：engines 精确值与锁根是否同步？常量抽取是否遗漏 config.ts？无构建/无 node_modules 时预检是否可运行？错误 npm 路径是否泄漏诊断？preflight 成功是否被误当 full/审批通过？

## G. realpath 修复的代表性差异（仅测试）

对应主文 §7.3、AC-16。示意片段省略既有写夹具、ctx 装配和清理；导入 realpath 与现有 fs/promises 导入合并，不新建通用路径框架。

```javascript tests/plugin.test.mjs
const canonicalRoot = await realpath(root); // root 已经由 mkdtemp 创建
// ... existing fixture setup and discovery call ...
assert.equal(result.projectPath, canonicalRoot);
```

```javascript tests/runtime-plugin.test.mjs
// npmCliPath 为按主文 §7.3 验证过的测试输入；不搜索项目或 PATH。
const canonicalRoot = await realpath(root);
const canonicalNode = await realpath(process.execPath);
const canonicalNpmCli = await realpath(npmCliPath);
// ... existing trusted runtime setup and preview call ...
assert.equal(plan.projectPath, canonicalRoot);
assert.deepEqual(plan.tasks[0].argv,
  [canonicalNode, canonicalNpmCli, 'run-script', 'test', '--']);
```

测试专用输入 `DSH_PROJECT_CHECK_TEST_NPM_CLI` 由验证者提供绝对路径；Windows 未设置时可保留现有相邻 npm 默认值，其他平台缺值明确记前置受阻，不猜 POSIX 布局。显式提供的相对/悬空/非普通文件路径或错误 metadata 必须失败，不改为 skip。输入别名可以传给可信部署配置，但其规范期望值由已有文件得到；该环境变量不加入产品 schema。精确 Node 或服务不可用单列受阻，部分元数据测试通过不替代完整 runtime 子项。

仅规范化期望值，实际值必须仍为宿主规范输出；路径输入继续可以使用原始 root。比较 `realpath(actual) === realpath(expected)` 会掩盖返回非规范路径的缺陷，不采用；`[withheld]` 断言仍独立保留。测试后删除原始受控 root，不扩大清理范围。新增别名用例先分别 realpath 已存在的别名并确认相等，不假定所有 macOS tmpdir 均具别名。

Review：修复是否只消除测试夹具误判而保留 fs.contains/lstat/拒绝用例？未创建链接/没有 macOS 的场景是否明确受阻？runtime/npm 不支持 macOS 时是否仍保留 AC-16 未关闭而非改为静默通过？

## H. 复现与真实旅程观察（部署/测试，不改插件协议）

复现状态为 source_verified → dependencies_ready → built → loaded → session_ready → observed → unloaded；每一节点有命令/版本/退出事实，缺一项就不能签署对应后续状态。失败构建不继续加载历史 dist；预检通过不自动跳到 session_ready。来源清单字段与维护位置见主文 §7.1，不在 RunReport 新增 provenance 字段或 export 回执。

现有 schema 不变：discover → preview(taskIds) → run(plan) → report(runId)。真实用户批准/拒绝由宿主处理；新的旅程必须新预览。取消需 readiness 后从宿主入口触发，run 的 AbortError 不视作成功返回；在同会话、TTL 内读 report，之后卸载。观察者只管理已登记夹具/PID，按受限 provider 真实行为记录 managed range 与独立进程观察差异，不将所有系统后代纳入无依据的成功承诺。

Review：固定 Fork 构建是否确实是启动入口？插件/宿主是否解析同一 Cordis 和服务实例？是否借临时 junction/个人 profile 绕过干净安装？full 不足时是否零启动保留阻塞？首个 M2 切片是否被错误升格为 TC-01～10 全部通过？

