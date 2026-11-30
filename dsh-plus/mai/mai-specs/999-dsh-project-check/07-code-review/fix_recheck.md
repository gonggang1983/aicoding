# Feature 999：第 7 步修复与复评

[初评报告](code_review.md) · [BRIEF](../BRIEF.md)

## 第二轮评语整改复评（2026-11-25，当前）

**CR-PKG01/P1 的过时装包契约已修复；仅此开发测试增量有条件合并。** 不将其解释为35文件包安装/Loader已通过或业务AC关闭。同一助手按 my-implement-code → my-review-code 顺序实施/自复评；standard Profile、有效来源及比较范围见 [code_review](code_review.md) 当前小节，未修改规格或生产契约。

| 变更/检查 | 实际结果与边界 |
|---|---|
| `tests/helpers/package-manifest.mjs`（新增） | 显式16模块 × JS/声明 + README/package/patch，共35文件；逐路径完整比较，不从实际dist推导期望，不以数量代替白名单 |
| `tests/package-manifest.test.mjs`（新增） | 真实禁用脚本 pack dry-run；核对精确 engines；缺toolchain、额外源码脚本、等量替换为.env 均拒绝；正常测试不安装/生成tgz |
| `tests/packaging/package.test.mjs` | 复用契约，替换33断言；安装后增加精确engines及toolchain JS/声明字节对照。后续仍在独立授权的临时安装套件运行；本轮只语法检查，未实际安装 |
| 修复前实际复现 | pack dry-run=35；用原33预期断言，退出1。不是运行安装套件后的失败 |
| 全量 `npm test` | strict build通过，退出0；**170项/167通过/0失败/3跳过**，旧macOS两项及后代EPERM一项仍待验 |
| 定点 `node --test --test-reporter=tap tests/package-manifest.test.mjs` | 退出0；2/2通过/0跳过 |
| `node --check tests/packaging/package.test.mjs` | 退出0；只证明语法，不是Loader/安装证据 |

新增测试文件和受审修改均实际阅读，检查了缺失、额外、同计数替换的失败路径、主套件glob与安装套件共用逻辑；无新增确认阻断代码问题。输入45文件聚合SHA及三个变更文件SHA、实际命令/时间/退出码、失败获取与清理见[本轮证据](../08-acceptance/evidence/feedback-round-2.json)。未改package/lock、生产src、审批/containment/full；历史33文件装包证据仍仅历史。

来源重查refs成功，但clone超时、固定commit浅fetch curl28，均未获得Git源码证据且已最终清理。只读检查已安装provider源码和lib确认：Windows默认唯一windows-acl恒报partial，与当前full部署不能组成批准执行正例。此项必须交回能力/设计选择，不能靠再装一次解决；不改runnerCommand伪装full或降低要求。mai doctor=1的旧链接漂移未擅自同步，Skill可读可顺序执行不等于独立Agent可调用。完整合并/发布条件仍缺新包安装、固定Fork/构建/依赖图、真实UI/npm/后代/renderer和macOS。

## 前轮 R-T01/02 修复复评（保留历史）

**结论：CR-T01/P1 已修复并复核关闭；本轮开发增量有条件合并。** 未确认其他阻断本轮的新增源码缺陷；这不是发布/完整交付或 AC-15/16 签署。与 [初评](code_review.md) 同一 HEAD `a17f72372f9ccda1047b3b9ba21b942a0a56dc37` 上的未提交工作树，同一助手顺序初评→实施→复评，没有第二人独立审查。有效 Profile/来源/范围见初评当前小节；memory recall(implement/code-review) 均空，不创建记忆。

### 修复与复核

- `scripts/check-environment.mjs:74–85`：优先使用 Node 的 import.meta.main；较旧 Node 无此属性时，对入口与模块路径各取真实路径比较，替换词法 URL 相等判断。仍仅在主入口执行 checker，import 时不触发预检/打印/设置失败退出码。没有对 npm 输入新增搜索或执行操作，不改 readStable/版本判断/生产读取与审批。
- `tests/environment.test.mjs:135–164`：复制无 dist/peers 的源码至自有临时树，建立真实目录 junction，分别从普通及别名入口用真实 Node 启动固定 checker；有效输入必须 stdout 有固定成功消息且 exit=0，未知/相对/缺失文件输入必须 exit=1 并有固定安全消息。移除副本 manifest 后，两入口均安全失败；随后仅 import，两入口均 exit=0 且零 stdout/stderr，证明不会误触发预检。子进程超时 5 秒，链接不能创建才分项受阻；当前 Windows 新项真实执行，无新增 skip。
- 修复前新增回归红灯：alias 正例虽然 exit=0，但 stdout 为空，固定成功诊断断言失败；并非通过修改期望/规范化 actual 抹去问题。
- 修复后保留 DR-01 的规范 CLI 元数据定位/metadata 链接拒绝和 DR-02 的完整路径/argv 严格比较；原 MetadataReader/contains/lstat、coordinator、runner、schema 和运行策略不改。未降低 full 要求或做无约束重试。

### 实际命令与结果

cwd=`dsh-plus/mai`（初评隔离探针从仓库根运行），Windows x64、Node v24.18.0、npm 11.16.0，使用已有依赖。

| 步骤 | 命令/观察 | 退出码与结果 |
|---|---|---|
| 初评 | 自清理 inline Node 副本+junction 探针；普通/别名入口各 `--unknown` | 探针 0；普通 status=1/ENV_ARGUMENTS，别名 status=0/空输出，确认缺陷 |
| 修复前已有测试 | node --test --test-reporter=tap tests/environment.test.mjs tests/toolchain.test.mjs | 0；13/13 通过，未覆盖入口别名 |
| 红灯 | node --test --test-reporter=tap --test-name-pattern='source directory alias' tests/environment.test.mjs | **1；1 项失败**，期望 ENVIRONMENT_OK，实际空字符串 |
| 定点绿灯 | node --test --test-reporter=tap tests/environment.test.mjs tests/toolchain.test.mjs tests/runtime-toolchain.test.mjs tests/plugin.test.mjs tests/runtime-plugin.test.mjs tests/config.test.mjs tests/host.test.mjs tests/project.test.mjs tests/runtime-policy.test.mjs | **0；76 项，74 通过、0 失败、2 macOS 跳过** |
| 全量 | npm test（pretest 含 strict TypeScript build） | **0；168 项，165 通过、0 失败、3 跳过**；约 9.0 秒 |
| 实际可信部署 CLI | node scripts/check-environment.mjs --npm-cli <已有 Node 相邻可信 npm CLI 绝对路径> | 0；ENVIRONMENT_OK，不执行 npm CLI |
| 实际负例 | node scripts/check-environment.mjs --unknown | 1；ENV_ARGUMENTS + 固定建议 |
| 路径 | node .agents/skills/my-create-feature/scripts/validate-feature.mjs --feature mai-specs/999-dsh-project-check --artifact code-review | 0；valid=true，issues/warnings 均空；不代表内容验收 |
| 包清单 | npm pack --dry-run --json --ignore-scripts | 0；35 文件（dist/README/package/patch），无 scripts/tests/docs/node_modules；未创建或安装 tgz |
| 收尾 | git diff --check；检查自建 review-entry/preflight 临时根与包根 tgz | 0；无新增残留 |

3 项 skip 仍是 macOS 原生 discovery/runtime 两子项及原受限后代 spawn EPERM；不作为通过。本轮新增入口回归使用 Windows 真实 junction，不替代 macOS 系统别名验收，也不证明 npm/UI/后代能力。没有第二个真实 Node 环境，旧 Node 入口 fallback 仅静态复核；不冒称旧版本兼容认证/真实 Node 不匹配环境通过。manifest/版本接缝负例仍只是开发测试。

### 修复后指纹与变更边界

| 文件（包根相对） | SHA-256 |
|---|---|
| scripts/check-environment.mjs | C7CDB9EBBC7C5E2E65F6374F53F60FF2E414D217E14F2F39ACA02A3224771762 |
| tests/environment.test.mjs | E26EF4EF4A6F5E7AA305C32C2D0C2B4B16A3611140A545F22373DEB8A53C035C |
| package.json（本阶段未改） | 55D4116B42B214807F4E61D2113413396A8BAC851934E3F58E710D56AADCEF84 |
| package-lock.json（本阶段未改） | 17825C56E90E52D5BF733886826736486F1E4DC17992A39E89B9261288B157C1 |

其他受审 src/toolchain/config/host-runtime 与 plugin/runtime-plugin 测试指纹和初评相同。本阶段仅修复 checker、增加 environment 回归及更新 README/手册结果；评审/复评在既有登记路径增量维护，BRIEF 由主编排者同步。PRD/设计/测试计划的前序工作区修改保留，不改验收历史、Phase 或 ROADMAP，不安装/推送/连接模型/启动交互宿主/扩大权限。

### 未关闭条件与交接

本轮源码发现已闭环，第 7 步该切片结束。R-T03 固定 Fork/根入口/来源链、干净宿主与新包安装、真实 Node 不匹配环境、macOS 真别名、真实 UI/full/npm/pre/post/受管后代/renderer 均仍待验证；不能称 M1/M2/M3 完成。旧 33 文件包的 1/1 是历史，与本轮 35 文件 dry-run 不互换。已有 TC-11/12/13 与原 TC 覆盖后续证据，未新造测试计划或补写第 8 步通过记录。下一优先动作是用户/部署者落实固定 Fork 和真实验证环境/授权，再决定第 8 步续验；不自动跨阶段。

---

## 历史后续装包增量

用户随后明确授权临时目录离线安装并禁用生命周期脚本。已执行 `npm run test:package`：strict build 与独立装包套件 **1/1 通过、0 失败、0 跳过**，真实 patch/Loader 从安装后的 tarball 加载、never-policy 拒绝、取报告和卸载均通过；新增临时目录残留为 0。详见 [package_recheck.md](package_recheck.md)。以下原复评与当时待授权记录保留为历史；其中“独立局部装包验证待执行”已由本增量关闭，UI、npm/后代和源码制品对应仍待验。没有进入第 8 步。

## 结论（源码修复复评时）

**本轮两项已确认源码发现均已修复并复核关闭；代码层面有条件合并，仅限开发增量，不给出发布/完整交付的无条件合并建议。**

R-01（P1）不再把 task-controlled stderr 匹配当作未启动证明；R-02（P2）合法 Git T 状态保留。仍保留真实 UI、Windows npm/后代、独立装包及固定版本制品对应的交付条件。第 7 步本轮评审→修复→复评已执行，不自动进入第 8 步，不标业务 AC 通过。

本轮无子 Agent 工具，由同一主 Agent 按角色顺序完成初评落盘、基于 `my-implement-code` 的局部修复和 `my-review-code` 复评；不是独立第二人审查。Profile/模板/有效需求来源及范围沿用初评报告。

## 修复及复核

| 发现 | 最小修复 | 复核证据 | 状态 |
|---|---|---|---|
| R-01 / P1 | `src/runner.ts:100–107`：匹配 runner fatal 时 started=possible，分类 unknown、原因 TERMINATION_OR_OUTCOME_UNKNOWN；不伪造 task 时间/退出事实；沿用 coordinator 的 unknown 停调度和 safe-cache | 修改原错误测试预期；新增 coordinator 协议测试确认真实 fixture 执行发生、launch 仅 1 次、第二任务 not_run、overall inconclusive、JSON schema/Markdown/cache/notices 一致；新增真实 Windows 受限 direct Node 测试，脚本到达 main、写 windows-acl-run: 并 exit 127，结果 unknown | 已关闭 |
| R-02 / P2 | `src/git.ts:36` 白名单接纳 T，不放宽非预期字符/破损数据 | 新增 ` T`、`T `、`TM` 三组逐字节/NUL/subtree 测试，保留路径和精确计数；Z 负例仍 incomplete | 已关闭 |

R-01 明确前置失败仍是 not_run（现有 synchronous preparation failure 回归通过）；正常非零退出仍 failed 并继续；真实根进程超时仍 failed；通道/受管范围不明仍 unknown。没有新增启动猜测、重试、权限提升或 provider 内部修改。命中 stderr 子串无法区分“wrapper 真失败”与“task 伪造”的两种来源，因此选择 unknown 是对现有 BR-05 的保守落实，不是把实际未启动编造成已启动，也不是把终态缺失改成通过。若未来需要精确 not_run，须宿主提供独立的任务启动回执，不能再凭日志推断。

新增 `tests/review-regressions.test.mjs` 为协议测试；真实 Windows 用例在 `tests/runner.test.mjs`，走原有 read-only sandbox/subprocess，不 mock confinement 或换原 argv 后备执行；非 Windows 明确不运行此平台特定用例。本机真实结果为 partial。该新用例证明 task 可实际输出与 active Windows wrapper 同形的消息，**不是 npm argv/lifecycle、后代终止或 UI 批准证据**。R-02 是 parser 层修复，未新增 OS 符号链接类型变更用例。

## 实际命令与结果

cwd：`dsh-plus/mai/`；实际版本：Windows x64，Node v24.18.0，npm 11.16.0。直接 DSH 依赖保持 0.2.2-rc.3、Cordis 4.1.0；同版不冒充源码 SHA 对应证明。

| 顺序 | 命令/操作 | 退出码及观察 |
|---|---|---|
| 初评 | inline Node Git T 与模拟 task/runner 子串探针 | 0；观察到 paths=[]/incomplete，以及 executed=true 却 not_run，确认缺陷，不称通过 |
| 红灯复现 | `node --test tests/review-regressions.test.mjs`（生产代码修复前） | 1；4 项失败。三组 T 被丢弃；coordinator 误启动第二项，launches=2 |
| 第一轮修复验证 | `npm test`（含 strict tsc build） | 0；147 项 / 146 pass / 0 fail / 1 blocked skip |
| 增加真实 Windows 回归后全量 | `npm test`（含 strict tsc build） | **0；148 项 / 147 pass / 0 fail / 1 blocked skip**；约 11.1 秒。新增受限真实 Node 同形消息测试实际通过 |
| 路径检查 | `node .agents/skills/my-create-feature/scripts/validate-feature.mjs --feature mai-specs/999-dsh-project-check --artifact code-review` | 0；valid=true，无 issues/warnings；仅证明产物路径合法 |
| 包清单检查 | `npm pack --dry-run --json --ignore-scripts` | 0；33 文件（dist/README/package.json/patch），无 tests/过程文档/node_modules；不是安装/patch 启动证明。README 随后仅更新最新统计和修复说明，白名单结构不变 |

唯一 skipped 是历史固定探针的 child spawn EPERM；未以新 skip 隐藏本轮缺陷。没有新增依赖或安装，没有模型调用、凭据读取、修改个人 DSH_HOME、关沙箱、扩 ACL、提交/推送/发布；自有临时 Git fixture 的初始化和提交仍限测试隔离树。

## 变更范围与最终指纹

本轮改动：`src/runner.ts`、`src/git.ts`、`tests/runner.test.mjs`、新增 `tests/review-regressions.test.mjs`；README 更新开发结果/边界。评审产物在本目录，索引由主编排者同步；不修改 PRD、设计、Phase 或 ROADMAP。package/lock、运行策略、审批语义、配置和宿主核心未变。

HEAD 保持 `ebdaabbc1e915b47a7a46294bdef6c8b3ecfda15`；原插件仍是未跟踪工作区，归因和比较限制不变。按初评同一算法：最终范围 38 个文件，聚合 SHA-256 `634d985682bd0d0926f637b6f63e79a0970aced0bf39b488ad2af85a19929ffd`。

| 文件 | 修复后 SHA-256 |
|---|---|
| src/runner.ts | 4f94784ac9e069db4f46a3955041e04d3e9ac67603b1dc6ab241e0a0ff4890a9 |
| src/git.ts | c12bd4d6b567925932d3b14f5830263b9df1dfff729fdb2d669ef95e2bd127e9 |
| tests/runner.test.mjs | 7b599bbe981cd194f3ea5aa33e94f1d01aa68a2ec129b117518f0d6851bd8509 |
| tests/review-regressions.test.mjs | 29a067ebba0a8f2a095a39efc738966f26900140bcee1118eda2c7e7578e6768 |

## 未关闭的交付条件与下一步

1. 优先取得独立临时目录离线 tarball 安装验证授权后，执行既有 opt-in `npm run test:package`，核查真实 Loader/patch 装配、never-policy 拒绝、取报告及卸载。它仍不关闭真实 UI 或 npm 执行 AC。
2. 安排目标版本交互宿主及用户审批参与，依既有 TC-01/03/05/07/08 补展示、批准/拒绝/取消、取报告和长调用证据；不要把协议 allowed-once 当作 UI。
3. 受限环境确认 npm argv/pre/post、后代创建/终止及版本制品来源；现有 EPERM 不解就保留受阻，不改变沙箱来使测试变绿。

这些已有 TC 覆盖，不重新创建第 5 步计划，不建立第 8 步验收文件。本轮后暂停，等用户确认后续验证授权和安排。
