# dsh-project-check 技术方案

> Feature：999 | Profile：standard | 状态：评语整改轮第 4 步修订稿；复评结论见评审记录，非实现或验收通过
> 需求来源：用户本轮已确认的 [PRD](../02-prd/PRD.md)，FR-01～12、BR-01～12、NFR-01～09、AC-01～16；AC 仅在 PRD 维护。
> 模板：`mai-specs/_templates/TECH_DESIGN.tmpl.md`，按无页面、无数据库插件裁剪。
> 本轮只读观察 HEAD：a17f72372f9ccda1047b3b9ba21b942a0a56dc37；PRD/BRIEF 有未提交更新，HEAD 不独自代表工作区内容。实际插件根为 `dsh-plus/mai/`，本轮只修改设计及索引，不改源码、依赖或宿主策略。

[返回 BRIEF](../BRIEF.md) · [供评审的代码设计](CODE_DESIGN.md) · [设计评审与修复复核](../04-design-review/design_review.md) · [历史导出研究（非首版依赖）](G03_EXPORT_CAPABILITY.md)

## 需求依据与验收

授权依据：用户“确认 PRD，继续更新技术设计”。PRD 上一轮的“待确认”是当时阶段状态，本轮确认记录于本文及 BRIEF；不在设计阶段改写需求。保留 npm 首发、Windows x64 必验、既有阈值及首版无报告导出。本轮补齐 AC-14～16 的文件级设计与验证依赖，不重开已移除的 G-03 导出研究。

已有实现覆盖四工具、冻结/单次审批、串行运行、安全报告及生命周期清理；局部实测见既有实施/验收记录，不重新计算通过数。本轮读到 `host-runtime.ts` 的精确版本检查、`host.ts` 的宿主读取边界，以及两份集成测试直接将规范路径与原始临时路径比较的断言。Fork、从零交互启动、真实批准 npm、后代管理和 renderer 证据仍待补。本文 §1～4 为保留并校正的核心契约，§5～6 保留历史任务沿革，§7 为本轮有效整改实施顺序；历史设计评审通过不覆盖本次新增方案。

## 1. 方案概述

### 1.1 最小方案与模块

单个 TypeScript ESM 插件包，实际位于 `dsh-plus/mai/`，过程文档位于其 `mai-specs/999-dsh-project-check/` 下。不迁移已有代码，不另建插件副本。复用 Cordis apply、工具注册、effect 生命周期及宿主 approval/fs/subprocess/sandboxPolicy/sandbox 服务。业务模块禁止直接 node:child_process、直接磁盘 I/O 或 shell 字符串兜底；node:crypto 仅用于 UUID/摘要。不新增报告专用 Service、原生文件后端、导出能力探测或为未来导出预留契约；仅使用现有宿主服务完成核心闭环。

四个工具：发现、预览、执行、取报告；不注册导出工具。不新增 UI、用户命令、数据库、后台队列、通用框架、远程适配或重试系统。前台调用遵守 exec.signal；最大 20×1800 秒能否被宿主承载须验证，不承诺无限等待。

依赖方向为 tools→coordinator→各业务模块，宿主 I/O 集中 host.ts/host-runtime.ts，纯规则不导入 Cordis；不拆多个发布包。下表为已有布局和保留职责，不代表每个历史候选文件实际存在；本轮拟新增文件单列于 §7。

| 核心文件/目录（相对插件包） | 职责 |
|---|---|
| src/index.ts、tools.ts、schemas.ts、host.ts、host-runtime.ts | apply、schema、工具注册、会话/审批/fs/进程适配 |
| src/types.ts、limits.ts | 类型、报告 schema、PRD 限额 |
| src/project.ts、config.ts | 路径、元数据、手工配置、工具链 |
| src/plan.ts、coordinator.ts | 冻结、归属、消费、项目锁、串行调度 |
| src/git.ts、runner.ts | Git 状态、argv 执行、取消、真实终态 |
| src/redact.ts、report.ts | 脱敏、真实结论、会话内双格式报告 |
| tests/ | 已有单测、临时样例和 Windows/宿主集成驱动；新夹具按需增补，不预建空目录 |
| package.json、tsconfig.json、README.md、cordis.patch.example.yml | 已有构建、独立打包与部署模板 |

### 1.2 关键决策与 Review

| 决策 | 推荐、成本与评审重点 |
|---|---|
| D-01 固定宿主源码 | 0.2.2-rc.3 + 历史设计 SHA；包已锁定，但包版本不证明源码对应。新增自有 Fork 与来源记录，优先由固定源码构建，不追随 master，详见 §7.1 |
| D-02 argv 执行 | node.exe + npm-cli.js，不调用 npm.cmd/拼 shell；部署配置可信 CLI 绝对路径；npm 内部 shell 仍须 AC-11 实测 |
| D-03 显式审批 | execute 内对冻结计划请求 ctx.approval，只放行 allowed-once；不关闭外围策略，可能出现双重询问 |
| D-04 无原始 spill | pipe 有界采集后脱敏，不继承控制台；牺牲完整日志恢复，避免原始 spill 泄密 |
| D-05 内存缓存 | 每会话最近 5 份报告/10 分钟，最多 10 个预览/10 分钟；取消后可取证，淘汰和重启明确 unavailable |
| D-06 首版报告仅返回 | 用户已批准移除文件导出；不实现导出工具/暂存/发布/清理/原生制品，不保留 unavailable 占位工具。宿主自身会话存储及获准脚本副作用照常披露 |
| D-07 精确环境契约 | 本轮收窄 engines 而非放宽生产版本门槛；复用运行期检查，新增只读部署预检及一致性回归，不引入自动版本安装器 |
| D-08 路径修复限测试 | 对已有夹具的期望路径 realpath，保持返回值规范路径断言；不对任意实际返回路径再次 realpath 掩盖非规范输出，不改生产 contains/lstat 规则 |

维护成本集中于 host API、报告 schema、脱敏规则与 Windows 测试。升级宿主重跑审批/沙箱/取消/安装；脱敏修改重跑泄漏扫描。减法检查去掉跨进程锁、持久历史、实时 UI、DAG；跨实例并发不在 NFR-07 保证内。

## 2. 详细设计

### 2.1 结构与配置

Task={id,name,script,args:string[],timeoutSeconds}。id 非空唯一；script 必须为 scripts 自有键，禁止 NUL 和以 '-' 开始的名称以免 npm 选项歧义。未知字段拒绝，不能注入 command/env/cwd。

私有 Plan 包含随机 planId、owner 会话对象身份、规范项目 target、过期时间、文件摘要、工具链身份、有序任务、不可变 argv/cwd/timeout、digest。摘要使用固定字段规范 JSON，含完整 package/config 字节 SHA-256、包管理器声明/锁文件存在性、Node/npm 路径/版本。不声称锁定全部源码。读取前后 stat 版本变化重读一次，仍变化返回 PLAN_UNSTABLE。

PublicPlan 含 planId/digest、项目、任务、命令参数/目录/超时、风险/有效期；run 回传公共快照必须与缓存匹配，传入 argv 绝不成为执行依据。秘密字段脱敏，私有 argv 不进输出；脱敏后无法核对操作则阻断，要求移除参数秘密。用户必须知晓模型参数会在 execute 前被宿主记录，不要将秘密作为工具参数。

RunReport v1 覆盖 PRD §8.3，额外记录 approval.outcome、policy.mode/enforcement、原因码及完整性。规范 JSON/Markdown/缓存/日志均只含安全投影，不含原始配置、异常 cause 或秘密列表。未启动项时间/退出码/耗时为 null；已启动不得伪造终态。reason 与四类 status 分开。非法调用用稳定 HarnessError（import 待编译核对），检查失败返回领域报告。

项目手工文件 `.dsh-project-check.json`：version=1、tasks、可选 redactLiterals:string[]。未知版本/字段、空秘密字面值、非法类型拒绝。无配置只发现，不自动创建。默认/上限直接采用 PRD：120 秒、1～1800 秒、20 任务、64 KiB 合计输出、200 Git 路径、单文件 1 MiB、终止确认 5 秒。

可信插件部署配置 nodeExecutable/npmCliPath 绝对路径，模型/项目不可覆盖。Node 可经 fs.processPathFromHostPath(process.execPath) 映射，失败要求显式配置；npmCliPath 指向已安装 npm/bin/npm-cli.js，核对所属 package.json name/version，不从项目 node_modules 查找。固定 Node 24.18.0/npm 11.16.0，宿主内嵌 Node 不同须重新固定验证。显式非 npm 声明、pnpm/yarn 锁文件冲突、npm 版本不符阻断。缺依赖不自动安装。

### 2.2 接口与流程

| 工具 | 输入与输出 |
|---|---|
| project_check_discover | 可选 projectPath；默认仅会话 cwd，无 cwd 要求路径；返回发现报告 |
| project_check_preview | projectPath、taskIds；空选不执行，按配置顺序，返回 PublicPlan |
| project_check_run | PublicPlan；真实审批后执行，返回 RunReport/Markdown，无 approved 参数 |
| project_check_report | runId；仅同会话缓存，取消后可取部分证据，跨会话拒绝 |

工具根额外字段显式拒绝（defineTool 隐式根默认开放）；输出声明 ValueSchemaSpec，render 从同一安全 JSON 派生 Markdown，不仅脱敏展示。固定文案引用 PRD COPY-01～08，不另维护真源。

1. **发现**：经 ctx.fs 解析/校验普通目录及部署允许读取边界，以 readBytes 的 1 MiB 上限读取元数据，拒绝配置链接逃逸；不回传原始 scripts 正文。限定本地 Windows 同执行世界 provider，远程组合明确不支持。
2. **预览**：校验 taskIds，按配置顺序冻结计划，列未选项；不向祖先切换执行目录。发现/预览均不执行 npm 或生命周期脚本。
3. **审批**：按规范 targetKey 获取实例内项目锁，等待审批也占锁，重复请求 busy。校验 owner/有效期并单次消费 planId，拒绝后也不复用。request 使用真实 agent/callId/signal，reason 含安全计划/digest/argv/cwd/超时/生命周期风险；必须当前 turn 打开。异常或非 allowed-once 不启动；不把外围 pre-execute 放行当成本次计划批准。
4. **逐项复核**：批准后及每项启动前核对文件/锁标志/工具链和当前 sandbox policy；变化停止余下调度，余项 not_run/PLAN_CHANGED，已执行项保留结果。不能自动重新批准/重试，不声称原子锁定全部源码。
5. **启动**：固定 argv=[nodeExe,npmCli,'run-script',script,'--',...args]，cwd 为项目。sandboxPolicy.resolve({session}) 不传 mode 提权；受限模式经 sandbox.confine，返回 argv 原样交 subprocess.spawn，失败不原始 argv 回退。danger-full-access 仅在宿主已经选择时使用并披露。partial enforcement 必须呈现，部署要求 full 时拒绝 partial，不声称绝对隔离。
6. **采集**：stdin ignore、stdout/stderr pipe、无 inherit/spill，graceMs 显式指定；不从项目注入环境变量，使用宿主清理环境。每项独立 deadline，审批不计执行超时。普通非零退出后继续；整次取消/卸载停止调度。
7. **终止**：terminate 后最多等 5 秒确认 waitForExit 的 managed range 为空；不能确认则 unknown 并停止后续调度。根进程 close 不等于进程树结束。done reject 不证明没启动；仅明确启动前错误可 not_run，其他 unknown。正常码 0 但仍有后代时也不立即 passed，等至 deadline 终止并分类；已确认超时的本项 failed，确认结束后可继续其他项。
8. **取消证据**：遵守宿主 AbortError 传播契约，不把取消包装成成功工具结果。finally 将已脱敏部分报告缓存到会话，后续 report 可取；不发异步模型消息。卸载清理中止 controllers 并尽力确认退出，注册由 Cordis 注销；崩溃不承诺持久报告。
9. **结论**：selected 有 failed→failed；否则空集、有 not_run/unknown 或缺必要执行证据→inconclusive；否则 passed。未选项不覆盖，Git 缺失只标变更证据缺口；两格式由同一安全结果生成。

### 2.3 Git、脱敏与报告返回

**Git**：可信 resolveExecutable('git')，固定 argv 禁可选锁与 fsmonitor，读取 rev-parse/status --porcelain=v1 -z --untracked-files=all -- 。用项目 cwd，仓库根可在上层，但只保留目标子树；路径用 literal pathspec，不成为魔法表达式。解析 XY/重命名第二路径/NUL，不读正文或 diff、不改索引。固定元数据调用不属于项目脚本，但仍经沙箱；不可用降级。采集设 10 秒截止。流式解析并用有界 top-200 集合/计数，不存整个仓库列表；异常编码/超长单记录隐藏且标不完整，无法精确计数则 omittedCount=null，不编造。重命名跨子树需测试，前后差异不全部归因任务。

**日志**：两流独立 UTF-8 解码与跨 chunk 重组，合计原始保留上限 64 KiB，保留前缀；达限仍消费、丢弃后续。完整记录才脱敏；无换行超长记录/预算末尾半记录整段隐藏，防截断秘密泄露。先在未经换行/控制字符规范化的完整保留缓冲上标记用户字面值的全部匹配区间（含重叠匹配），覆盖跨 chunk/换行；可能构成字面值的预算边界尾段也标记隐藏。不得先删半记录或规范化再匹配原字面值；否则含 CRLF/控制字符的字面值会失配。隐藏区间不参与后续拼接形成新文本，不能让删除操作重新拼出秘密。完成字面值遮蔽、半记录隐藏后，再规范化控制字符并应用已知凭据规则及安全输出检查；不能确认安全则隐藏整字段。规则覆盖 password/token/secret 赋值、Authorization、URL userinfo 及用户敏感字面值，不保证恶意编码/未知秘密全检出。无法安全处理片段不输出。路径、命令、参数、错误也走安全投影；不 console.log 原始异常。Markdown 转义 HTML/表格/控制字符和围栏内容，不生成可执行链接，不执行日志指令；报告含 COPY-04/05。

**报告返回契约**：discover/run/report 返回安全 JSON，Markdown render 从同一对象派生。不接受报告目标目录、文件名、导出开关或写盘参数；不注册 project_check_export。报告只保存在有界会话内存缓存，不建立报告文件、暂存文件、持久历史或自动恢复逻辑。取报告必须校验会话归属和 TTL；过期/重启返回 unavailable，不重新执行任务。

**G-03 范围处置**：用户已明确移除首版报告文件导出，因此原导出竞态 R-01/G-03 不再适用于首版，不是技术修复或安全验收通过。前轮设计/探针保留为历史，不依赖、不继续研究。不得保留一个永远拒绝的导出工具冒充最小实现。

**仍需验证的边界**：元数据读取依宿主文件策略，执行仍经真实审批、当前 sandbox policy 与受限 subprocess；不绕过读取/执行拒绝。报告不落盘不等于脚本只读或 DSH 不保存会话，风险依 PRD BR-08/09/10 明示。产品验收需验证两格式一致、报告写盘调用不存在，以及真实宿主批准/拒绝/取消闭环。

### 2.4 供评审代码

见同目录 [CODE_DESIGN.md](CODE_DESIGN.md)：类型与不变量、一次性审批、调度及终态优先级、日志边界。所有片段为未编译设计示意，不是源码或测试证据；外围装配/完整 schema 留给实施，不用空函数隐藏核心分支。

## 3. 风险与实施前门槛

| 门槛 | 触发/影响 | 最小验证与处理 |
|---|---|---|
| G-01 发布与装配 | 源码版本不等于 npm 可用包；类型或 provider 不匹配会阻断加载 | 固定 SHA 对应包/制品，真实独立包加载及 tsc；失败回报，不偷换版本 |
| G-02 Windows 执行 | npm 转发可能二次 shell 解释；ACL 为 partial；Job/fallback 有范围限制 | 中文/空格/元字符、副作用标记、子进程取消、Job 支持实测；不扩大权限，不用 shell fallback |
| G-03 历史导出竞态 | 用户已批准移除首版文件导出，不再作为首版阻断 | 历史问题未技术解决；首版验证无导出工具/写盘接口，未来恢复功能须重新立项评审 |
| G-04 宿主审批与取消 | 审批 reason 是否完整显示、长调用/abort 是否丢弃返回结果尚未实测 | 真 UI 批准/拒绝/不可用；取消后 report 取证；缺模型配置则记录受阻 |
| G-05 输出与资源 | 截断或跨 chunk 可能泄密，Git/输出可无界增长 | 大流/半记录/跨 chunk 秘密扫描，原始日志不得 spill；失败时隐藏，不降规则 |

G-01/02/04/05 仍须相应真实证据；历史局部测试不整体关闭这些门槛。G-03 保持移出范围。本轮新增 G-06（Fork/干净启动/源码制品对应，AC-14）、G-07（环境契约一致性，AC-15）、G-08（macOS 规范路径回归，AC-16）。设计与无副作用规则修复可不依赖真实 UI；批准执行必须满足来源、交互、审批参与和既定 full 要求。条件不足只暂停相关验证，不修改预期。本轮停在第 3 步设计，不执行后续评审/实施。

## 4. 兼容性与证据

### 4.1 固定基线

- 官方仓库：https://github.com/deepseek-ai/deepseek-harness
- 历史设计阶段 API 查询 master 得到 SHA（本轮未联网重查）：`39163dd30f703a79079e2d2446545cff3c453738`。
- 该 SHA 根 package.json：0.2.2-rc.3，Node >=24.9.0；tools 包同版，Cordis 4.1.0。
- 历史实测环境为 Node v24.18.0/npm 11.16.0；本轮只核查设计/代码，不将历史环境当作本次运行结果。真实 Loader/never-policy 服务有局部证据，无完整交互批准闭环。
- 当前 package.json 已固定 Cordis 4.1.0、DSH peers/dev 包 0.2.2-rc.3、TypeScript 6.0.3 和 package-lock.json；依赖完整性不等于与设计 SHA 对应，当前 engines.node 仍为 >=24.9.0，须按 §7.2 修正。

| 组合 | 当前结论 |
|---|---|
| Windows x64 + 固定 DSH 包/Node/npm | 核心开发测试、真实发现/拒绝/装卸有历史局部证据；完整真实批准、npm/后代与源码对应仍待验 |
| 其他 DSH 版本、macOS/Linux | 未验证，不声称支持 |
| pnpm/yarn 项目执行、远端 provider | 不支持；发现可提示 |
| 报告 JSON v1 | 新协议，无旧报告迁移；未知版本拒绝解析 |

独立包导出 apply/name/inject，编译产物 dist；npm pack 仅打包 dist/说明，不发布仓库或秘密。通过宿主 --patch 贡献绝对模块路径（教程确认）；从压缩包装到独立目录后加载，不改核心。卸载 overlay 后工具贡献消失，运行任务清理；首次真实安装命令由制品形态确认，不捏造未经核对的 CLI。宿主构建用 pnpm 不表示插件能执行 pnpm 项目脚本，两者范围不同。

### 4.2 已读远端依据

以下均为同一固定 SHA 下的相对路径，可在官方仓库 blob/<SHA>/<path> 复核；通过只读 HTTP 获取，没有将官方源码复制进项目。

| 路径 | 已核实内容 |
|---|---|
| package.json、vendor/cordis/package.json、packages/core/tools/package.json | 版本、Node 下限、导出及 peer 形态 |
| docs/user/develop/basic/tool.zh.md、index.zh.md | defineTool/apply/inject、绝对路径 patch、effect 清理 |
| docs/cookbook/adding-a-tool.zh.md | exec.signal/agent/token、规范 JSON、abort 传播、纯渲染 |
| docs/subsystems/approval.zh.md、packages/interaction/user-approval/src/types.ts | request 字段、allowed-once、open turn、失败拒绝 |
| docs/subsystems/sandbox.zh.md、packages/shell/pwsh-sandbox/src/index.ts | resolve/confine、受限策略、partial、无隔离回退禁止 |
| docs/subsystems/subprocess.zh.md、packages/subprocess/subprocess/src/index.ts | argv、不经 shell、pipe、terminate/waitForExit、done 失败不证明未启动 |
| packages/subprocess/subprocess-local/README.zh.md | Windows Job/fallback、breakaway、范围可观察性限制 |
| docs/subsystems/filesystem.zh.md、packages/fs/fs-sandbox/src/index.ts | readBytes/contains/createIfAbsent、fs 意图事件、残余 TOCTOU |
| 路线 A 补证：docs/user/develop/framework/service.zh.md、basic/index.zh.md；Microsoft Windows API 文档 | 独立 Service/patch 扩展接入与候选句柄原语；具体来源和证据限制见能力附录 §2，不是运行证据 |
| 第 4 步复核：packages/fs/fs/src/index.ts、packages/fs/fs-local/src/index.ts、packages/fs/fs-local/src/fsio.ts | 公开路径型接口无受约束目录句柄契约；writeFileAtomic:605～687 的路径型暂存、硬链接 no-replace 发布与清理；非运行证据 |

一次 GitHub recursive tree 请求超时，早期猜测的 core/fs、core/subprocess 路径返回 404；随后用子系统文档定位并读到正确源码，不把失败请求当核实证据。所有证据仅证明接口/源码事实，不证明本插件运行、安全或验收通过。

## 5. 初版依赖有序实施任务（历史计划，完成情况见实施记录）

| 任务 | 拟新增/修改文件 | 依赖 | 交付与验收映射 |
|---|---|---|---|
| T-01 门槛验证与最小装配 | package.json、tsconfig、index/tools/host、README、patch；阶段实施记录 | 第 4 步收缩版复评认可、第 5 步测试计划获批；G-03 按用户批准移出首版 | 固定制品和直接依赖；独立加载、真实审批/拒绝、signal、受限 spawn；AC-04/11/12；失败不得扩展实现 |
| T-02 模型与发现 | types/limits/project/config、对应 tests | T-01 | 单文件上限、无脚本副作用、非法配置与 npm 冲突；AC-01/02 |
| T-03 Git 摘要 | git、临时 Git fixtures/tests | T-01/02 | staged/unstaged/untracked/rename、子树/缺 Git/截断；AC-03 |
| T-04 冻结与审批调度 | plan/coordinator、并发及审批 tests | T-02 | owner、过期、单次消费、变更阻断、busy；AC-04/13 |
| T-05 执行与终止 | runner/host、Windows 子进程 tests | T-01/04 | 串行/非零继续、timeout/cancel/unknown、不重试；AC-05/06/07/11 |
| T-06 安全输出与报告 | redact/report、泄漏扫描/状态表 tests | T-02/05 | 64 KiB、跨分片/CRLF/控制字符字面值及重叠匹配、转义、双格式一致、无报告写盘/导出入口、真实结论、取消取证；AC-08/09/10 |
| T-07（已移除，保留编号） | 原文件导出任务不属于首版，无占位实现 | 用户批准范围变更 | 不实施；无导出工具/报告写盘的验证归 T-06（AC-10） |
| T-08 打包与文档 | README、package/patch、宿主验证驱动 | T-03～06（不依赖已移除 T-07） | npm pack 安装、发现/批准/拒绝/卸载、禁止行为扫描；AC-12/13 |

第 6 步仅执行经批准任务；第 7 步另作代码评审修复，第 8 步在真实 Windows DSH 逐条验收并归档版本/命令/报告/拒绝无副作用证据。mock 或 import 成功不能替代宿主闭环。当前只完成设计材料，Phase 仍为 draft，ROADMAP 不前移。

## 6. 编码优先接续（历史顺序补充，本轮接续见 §7）

来源：用户在第 6 步明确要求“继续，先把编码完成”。主编排者据此使用本作用域 my-create-design 做依赖顺序同步，再由 my-implement-code 实施。本节仅调整编码/验证的先后，不修改 PRD、审批语义、安全边界、通过标准或 Phase；上文第 4 步未授权状态保留为历史。实际代码根按既有第 6 步明确授权为 dsh-plus/mai/。

- T-02～06 的源码、纯规则、故障注入及本地开发集成可先补齐，不以 T-01 的真实 UI、npm 转发/后代终止证据缺失作为全部编码暂停理由；T-01/G-01/02/04/05 仍为发布/验收前必过项，未通过不得宣称产品可用或验收通过。没有授权扩大当前权限、安装或绕过沙箱。
- 运行时仍逐次真实审批、当前策略及 confinement；不可用就零启动拒绝。开发测试中的协议注入不等于宿主批准。四工具有实际实现；仅 tools/fs 装配时可独立发现，运行相关服务由生命周期子注入装配，完整部署需现有 approval/subprocess/sandboxPolicy/sandbox 服务。
- 沿用 CODE_DESIGN A～E 的冻结/消费/锁/终态/缓存不变量。宿主适配可拆 host-runtime.ts，纯类型归 types.ts；这不是新 Service 或发布包。工具 schema 可用现有 ToolDefinition 的原生 JSON Schema 完整声明，保持根/嵌套未知字段拒绝和同源安全 render。
- 输出先用更保守的整字段遮蔽替代精细区间替换：完整保留字段中任一字面值/凭据命中即整字段隐藏；截断、非法编码、控制字符或不完整流同样隐藏整个字段。不会删除片段重拼，不改变先匹配再规范化顺序；牺牲可见日志但不降低秘密保护。若未来改为区间保留，须重跑 AC-09。
- Node 身份先限定已映射的当前固定 Node 二进制；其他二进制/远程世界未获版本证据则拒绝。npm 采用可信部署绝对路径，核对固定包版本、完整 CLI/package 摘要和文件版本；不从项目 PATH/node_modules 自动寻找或安装。
- 核心代表逻辑仍为：consumeMatching → tryAcquire → realApproval(allowed-once only) → 每项重新 snapshot/policy → runTask → finally safeReportCache；拒绝也消费，取消仍传播，unknown 停止后续。Git 只读元数据固定命令经同策略执行，不归项目脚本审批，不读正文或变更索引；不可用只产生 Git 证据缺口。

历史依赖重排未变更业务预期。TC-01～10 继续保留；独立局部装包已有后续历史证据，但不是从零宿主启动或交互批准证明。本轮新增 AC-14～16 须更新测试计划，不直接沿用旧计划宣称覆盖。

## 7. 评语整改轮增量设计（当前待评审方案）

### 7.1 自有 Fork、入口与可复现宿主（AC-14）

**布局与来源**：插件继续由本仓库维护，不复制到另一目录。自有 DSH Fork 单独托管，上游基线沿用 §4.1 SHA；Fork 账号/URL 由用户提供或在明确授权后创建。验证时在本仓库之外的隔离目录获取固定 commit，避免把宿主源码、node_modules、个人配置或模型凭据提交到作业仓库。不新增 submodule、vendor 源码或自动 clone 安装器。

拟新增仓库根 `README.md`，链接 Fork、`dsh-plus/mai/`、SDD、安装手册与验收记录；安装入口顶部明确精确 Node/npm 和 blocked 状态。插件 README 与现有手册同步引用同一宿主复现说明，不维护两套互相漂移的完整启动教程。

拟新增 `docs/host-reproduction.md`（以下未特别说明的路径相对插件根），作为命令步骤唯一详细维护点；另新增 `docs/host-baseline.json`，只记录公开来源与交付身份：上游 URL/commit、自有 Fork URL/commit、插件 commit 及工作区差异说明、构建使用的包管理器/版本、宿主锁文件 SHA-256、制品相对路径及 SHA-256。实施前未知值保持未完成，不编造 SHA 或把占位基线用于验收。安装后的实际宿主模块解析路径与版本，作为验收环境证据另记，不填个人路径/秘密进公开清单。

**制品策略**：优先从固定 Fork 源码按其实际包管理器/锁构建并启动，加载已构建的独立插件包，验证它解析到同一个宿主 Cordis/服务依赖图。不能通过另装同版本 registry CLI 冒充运行 Fork 构建。若工具链必须使用已发布制品，应提供可信的源码到制品对应链；无法建立则保留 B-03。哈希只证明字节身份，不证明来源可信或可重现构建。

**从零复现步骤契约**（后续实施核对实际脚本后填入精确命令，不猜测 Fork 的 build/start 命令）：

1. 在干净目录获取固定 Fork 与插件源码，核对 commit、差异与锁；不复用现有 node_modules、临时 peers junction 或个人 profile。
2. 检查 Node/npm；宿主若用 pnpm 构建，另按 Fork 的 packageManager 固定其版本，单列授权及要求，不代表插件支持执行 pnpm 项目。
3. 使用宿主真实锁定安装命令；先审阅 lifecycle/可选原生依赖。禁用安装 hooks 可能使交互能力不可用，不把 import/help 成功当 UI 可用，不自动 rebuild 或联网补包。
4. 分别构建宿主和插件、打包插件，记录本次 tarball 摘要；每步检查退出码，失败即停，不加载旧 dist。插件安装到隔离宿主依赖图，核对精确 peers 和模块解析；不以 legacy-peer-deps 成功代替兼容核验。
5. 用独立 DSH_HOME/profile 和授权的凭据配置方式装配必要服务，overlay 使用可信绝对 readRoot/node/npm 路径、`requireFullEnforcement: true`。不读个人 profile 或输出完整配置，不索取用户密钥。
6. 用固定 Fork 的真实交互入口启动，核查会话/turn、审批 UI 和四工具。后台启动必须记录确切 PID 及对应停止命令，不笼统杀所有 node。
7. 按 §7.4 验证、取消、取报告、卸载和停止，审查项目/依赖变化。只清理本轮已登记夹具，不删未知临时目录。

Fork 服务依赖/打包布局或 UI 不足时记录具体阻塞，不能改核心绕过审批，也不以嵌入 Loader 替代从零真实交互验证。账号、安装/联网、模型连接和 full provider 均是实施输入，不阻塞本设计交付，但阻塞相应 AC 签署。

### 7.2 统一精确环境契约（AC-15）

**选择收窄，不拓宽兼容范围**：拟将 `package.json` 的 engines 改为 node=`24.18.0`、npm=`11.16.0`，同步 package-lock 根元数据；不改锁定 DSH/Cordis 版本。engines 通常只是包管理器告警，不能替代运行期拒绝；不新增 preinstall hook 或修改全局 engine-strict。

将现有 `host-runtime.ts` 的版本常量抽取至拟新增 `src/toolchain.ts`，并让 `config.ts` 的 npm 声明判断复用同一常量。类型模块只含版本与纯判断，不读磁盘、不启动进程。包 engines 和源常量有意保留两种消费形式，由拟新增 `tests/toolchain.test.mjs` 校验严格相等及锁根元数据一致；维护版本时必须同一变更更新并复验，防止新的双真源漂移。

新增部署者显式运行的 `scripts/check-environment.mjs` 和 `check:environment` 脚本。预检读取插件 package.json 的精确 engines、当前 process.version。Node 不匹配先安全失败，不探测 npm 路径。对部署者显式指定的绝对 npm CLI 输入先 realpath，再从规范 CLI 的 dirname/../package.json 定位 npm 元数据，不能从输入别名 dirname 推断。允许可信 CLI 输入为可解析链接，拒绝悬空链接；对规范 CLI 及上述 package.json 路径 lstat，要求普通文件，package.json 本身为链接仍拒绝，与生产 readTrusted 次序一致。读取设与运行期相同的 1 MiB 上限及读取前后文件身份/大小/时间稳定性检查，再判断 npm name/version；异常安全失败，不宣称该检查消除 TOCTOU。输入只允许文档约定参数，缺路径或不匹配非零退出，输出固定错误码与安全建议，不打印原始异常/文件内容。不从项目 PATH/node_modules 搜索，不运行 npm --version 或任何项目脚本，不安装/修复依赖、不自动写出文件。此脚本是源码部署辅助程序，直接 node 运行且不依赖 dist/已安装 peers；现有 tarball 白名单暂不包含 scripts，压缩包用户按手册做同等人工核查，不暗示包内存在该命令。

预检的通过只说明 Node/npm 元数据匹配，不表示 npm 分发包可信、宿主服务齐备或 full 可用。宿主版本/模块解析在部署说明核验，服务与 confinement 在真实会话和 `RuntimeHost.launch` 核验。运行期继续校验当前 mapped Node 身份、可信 npm CLI/metadata 摘要、冻结计划和逐项策略；预检结果不缓存为授权，不替代审批。发现路径不增加执行探针；不匹配环境可报告发现事实，但预览/执行仍按既有契约阻断。

### 7.3 规范路径测试修复（AC-16）

已定位 `tests/plugin.test.mjs` 的 `result.projectPath === root` 和 `tests/runtime-plugin.test.mjs` 的 `plan.projectPath === root`；root 来自 mkdtemp，宿主可能返回 realpath。拟在创建夹具后调用 node:fs/promises.realpath 得到 canonicalRoot，断言实际返回值严格等于 canonicalRoot。保留原 root 用于别名输入及清理，不能全局替换 `/private` 或让断言只比较 basename。工具输出若不是规范路径仍应失败；安全隐藏 `[withheld]` 的用例不执行 realpath。

同一 runtime 用例还须严格对照完整 argv：Node 期望值取 realpath(process.execPath)，CLI 期望值取 realpath(显式可信 npmCliPath)，继续检查 run-script/script/--/args；不能仅改项目 root 或对实际 argv 再 realpath 掩盖非规范输出。适用前提是现有 local fs/process 同执行世界，远程 provider 不据此泛化。

runtime-plugin 测试拟支持仅由验证者进程提供的 `DSH_PROJECT_CHECK_TEST_NPM_CLI` 绝对路径；这不是产品配置或模型输入。Windows 未设置时保留现有相邻 npm 默认路径；其他平台未设置时明确记录缺工具链前置，不猜测 PATH、Homebrew 或个人目录。已提供却相对/悬空/非普通文件/错误 npm metadata 属于失败，不以环境跳过吞掉；Node 版本或 provider 确实不可用则独立登记受阻，不计 AC-16 通过。配置/规范化只用于测试，生产设置仍由可信部署 npmCliPath 提供。

普通元数据夹具可做跨平台回归；runtime-plugin 涉及精确 Node、npm 与宿主 provider，macOS 缺执行条件不得靠跳过断言声称通过。另审查其他直接临时路径比较点，按真实 fs 规范处理而非批量改动所有 Windows 字符串样例。macOS 若 tmpdir 本身已经规范化，需显式确认两个已存在别名确实解析同一对象再运行别名用例；不存在就记录受阻，不伪造 symlink 前提。

生产 `MetadataReader.project/metadata` 的 fs.resolve、contains、lstat 和文件版本检查完全不变。重跑宿主拒绝、非文件、越界与配置链接逃逸回归；链接无法创建仍是受阻。直接 node:fs 仅限测试/部署脚本，不进入插件业务模块。

### 7.4 最小纵向切片及高风险续验

入口使用 §7.1 固定宿主与真实用户会话，沿用现有四工具 schema，不新增 approved 参数、快捷放行或报告写盘工具。使用验收专属、无网络依赖合成项目；短任务输出固定 run 标记与退出码，不借用生产项目。发现和预览分别记录未启动事实，UI 核对规范路径、argv、超时、digest 和生命周期风险后才一次批准。

成功旅程在同会话取回 run 报告，对照 JSON/Markdown、实际 npm 输出与外部观察，再卸载验证四工具消失。拒绝旅程必须重新预览并在真实 UI 拒绝，检查 main/pre/post 均无启动标记。取消旅程使用独立新计划，等待可观察 readiness 再经宿主取消；AbortError 照常传播，同会话取部分报告，独立记录根/已识别后代 PID 和退出事实；不能把取消按钮点击或根退出当管理范围清空证据。卸载后缓存清理，应先取取消报告再卸载。

首个切片可不测全量参数；其后依次验证：真实 npm 中文/空格/元字符及前导短横线 argv、pre/main/post 顺序与注入哨兵；0→非零→0 串行；超时/子孙 readiness/运行中卸载；真实 renderer 长输出/转义/安全隐藏与截断；批准后变更、busy、归属与重启。不得用 direct Node 或协议 fake 替代 npm/真实 UI。固定环境出现 EPERM 时保留 provider/策略/错误分类证据，不退到无约束执行、扩大 ACL 或修改 requireFullEnforcement；必要环境调整先授权并重测关联项。

### 7.5 文件级接续任务与依赖

以下 R-T 编号是本轮技术任务，区别于历史评审发现 R-01。全部为计划，未因写入本文而执行。设计评审与测试计划确认后才进入实施；不把整份设计当安装、Fork 推送或凭据授权。

| 任务 | 文件/交付 | 依赖与验收映射 |
|---|---|---|
| R-T01 环境对齐 | package.json/package-lock.json、src/toolchain.ts（新增）、config.ts/host-runtime.ts、scripts/check-environment.mjs（新增）、tests/toolchain.test.mjs（新增）；同步 README/手册 | 本轮设计复评与测试计划；AC-15。匹配/不匹配、可信 CLI 别名与规范包位置、metadata 链接拒绝、schema 不变回归；不执行项目脚本 |
| R-T02 路径断言 | tests/plugin.test.mjs、runtime-plugin.test.mjs，按需补已有读取边界测试 | 可与 R-T01 独立实施；AC-16/11；root/Node/CLI 的完整规范路径断言及测试专用 npm 路径前置；macOS 实测与 Windows 原边界回归，平台缺失单独受阻 |
| R-T03 来源及根入口 | 仓库根 README.md（新增或增量）、docs/host-baseline.json、docs/host-reproduction.md（均新增）、现有手册/插件 README | Fork 账号/权限及源码核查；AC-14。来源未知不编造，命令未经实际核对不称可复现 |
| R-T04 干净宿主 | 隔离目录固定 Fork 构建、插件装包/依赖图/overlay；复现说明填精确命令 | R-T01/03 + 安装/联网/交互授权；AC-14/12；禁止复用隐含 peers；验证并清理已登记临时资源 |
| R-T05 最小真实切片 | 受控合成项目、真实审批参与、实际双报告与观察记录 | R-T04 + full provider；AC-01/04/06/10/12 子项；取消部分报告与卸载顺序见 §7.4 |
| R-T06 高风险续验 | 复用现有 runner/workflow/runtime 测试并按需新增 npm/后代/展示夹具；若发现缺陷定点修复对应模块 | R-T05；AC-03～13 剩余范围；不预建新适配器绕过 EPERM |
| R-T07 交付回归 | 后续代码复评、验收记录追加，TC 与 AC 追踪、手册状态更新 | R-T01～06；完整 TC-01～10 + AC-01～16。AC-16 未验不影响其他局部验证，但阻止完整签署 |

### 7.6 测试交接、证据与减法检查

后续 `TEST_PLAN.md` 保留原 TC 编号和业务预期，为 AC-14/15/16 追加用例或明确子项；不将 16 个 AC 当 16 项自动通过。新增契约测试包括 engines/锁/纯常量/预检一致、缺失/错误 npm metadata 和无脚本启动；路径别名与安全负例分开。真实 UI 展示和满要求 provider 仍是人工/集成证据，不用源码关键字断言替代。

证据追加到既有 08-acceptance 目录，按本轮目录或时间区分：环境/制品身份、命令和退出码、配置的脱敏摘要、计划/run ID、审批/拒绝/取消展示、真实双报告与进程/副作用观察。保存行为由验收者执行，不改变插件无报告写盘功能。代码或宿主基线变化需说明旧证据是否重测；历史 147/148 及装包 1/1 仅作历史，不自动迁移到新环境。

成本控制：新增两个纯版本消费点用一致性测试约束，一份宿主详细复现说明、一份公开来源清单；不增报告字段、服务、自动部署器、UI、缓存持久化或跨平台运行适配器。Fork/清单的持续维护成本是每次宿主升级重做来源、干净启动与审批/沙箱验证；版本升级触发 AC-15 矩阵，路径修复不触发兼容平台扩张。若精确 Fork 无法与现有 peers/CLI 装配，在评审/实施中回报具体冲突，不静默换 SHA。

## 8. 本轮交接结论

用户已确认 PRD 和第 3 步设计，并授权第 4 步评审与修复。本轮初评记录于 design_review，按 DR-01/02 定点修订 §7.2/7.3、R-T01/02 与附录 F/G，再由同一助手进行文档自复评；最终结论以同目录评审及 fix_recheck 为准，不冒称独立第三方或产品验证。

本轮未改 PRD、生产代码、package/lock、现有测试计划或验收历史。Fork 信息/权限、真实交互及审批参与、满足 full 要求的 provider、安装/联网授权和 macOS 环境继续各自阻塞对应执行；不得以文档复评关闭。第 4 步完成后暂停，确认后才同步第 5 步测试计划，不自动编码、安装或启动宿主。

