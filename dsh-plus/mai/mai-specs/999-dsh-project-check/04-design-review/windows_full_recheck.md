# Feature 999：Windows / full 宿主能力定向评审

[登记评审入口](design_review.md) · [PRD](../02-prd/PRD.md) · [技术设计](../03-design/TECH_DESIGN.md) · [代码设计](../03-design/CODE_DESIGN.md) · [当前验收](../08-acceptance/ACCEPTANCE.md)

## 结论与授权

2026-11-26，用户明确允许自清理临时目录中的离线新包安装测试，禁用全部生命周期脚本；同时先评审满足既定 Windows/full 要求的宿主方案，不降低标准、不自动启动宿主或连接模型。按本作用域 my-review-design 与阶段契约完成定向只读评审；Profile=standard，mai=0.0.14，design-review recall为空。同一助手评审，不冒称独立专家审计。

**需要修改部署能力方案；当前没有证据充分、可直接投入验收的 Windows/full 组合。** 这不是 Windows 上理论上不存在实现的结论。现有插件在能力不足时拒绝执行是正确行为，不应“修复”为放行。R-T05/06 的真实批准执行仍暂停；离线装包可以独立完成，结果见[装包复核](../07-code-review/package_recheck.md)。

本报告不改变 PRD、TECH_DESIGN、CODE_DESIGN、TEST_PLAN、插件生产源码或依赖；不安装 provider/虚拟化组件，不运行 Docker/VM/ACL 诊断修复，不启用 Windows 功能，不创建服务，不改 ACL，不启动 CLI/Web/模型。不将后续建议当作实施授权。

## 1. 必须满足的现有约束

- PRD NFR-06、AC-11/12：Windows x64 本地 DSH、中文/空格路径、真实批准/拒绝和卸载；不能用 WSL/Linux npm 的结果替代 Windows npm/cmd 语义。
- PRD BR-08/12、AC-04/06：无批准零启动，批准仅覆盖本次冻结计划；取消/超时按 provider 可管理范围确认退出，未确认则 unknown，不能只观察根进程。
- TECH_DESIGN §7.1/7.4、现有 patch：`requireFullEnforcement: true`，partial/none 必须在任务 spawn 前拒绝；不改宿主核心绕过接口，不扩大已批准权限。
- CODE_DESIGN F/G、RuntimeHost.snapshot：映射正在运行的 Node、校验 targetKey 和精确版本；fs / subprocess / sandbox 必须处于兼容执行世界。Node 24.18.0/npm 11.16.0 不变。
- `dsh-sandbox` 的 full 指当前文件副作用策略的完整实施，**不是网络隔离、进程不可见或无穷尽安全保证**。不把其范围外能力另加为本轮必验条件。

## 2. 已核对的事实与证据边界

当前已安装 DSH 包为 0.2.2-rc.3；下列是安装目录事实，不证明它与选定 Fork SHA `39163dd30f703a79079e2d2446545cff3c453738` 完全相同。关键文件指纹在[本轮执行证据](../08-acceptance/evidence/authorized-package-windows-review.json)中登记。

| 依据（路径相对插件根） | 观察与影响 |
|---|---|
| `node_modules/@deepseek-ai/dsh-sandbox-local/src/index.ts:184,206` 及 `lib/index.js` | win32 默认候选仅 windows-acl，enforcement=partial。重复安装同版、准备好原生依赖或成功执行某个命令，都不等于 full |
| 同文件 `confine:343–361` | runnerCommand 分支以 bwrap 风格 profile 参数包装命令，并直接返回 full；这是部署者断言，不是 Windows 隔离能力探测或认证；不能任意填入 exe/docker 命令 |
| `dsh-sandbox-windows-acl/README.zh.md` 的已验证边界/已知限制 | 授权是对象 ACL，硬链接可将工作区授权传播到外部别名；孙进程 `stdio:pipe` 可能 EPERM，继承/忽略 stdio另有行为。与现有 EPERM 探针相符，但本轮未做系统调用诊断，不能据此断言已定位该实例全部原因 |
| `dsh-sandbox/src/index.ts:1–5` | sandbox seam 包装同宿主内核/文件系统 argv；容器、microVM、远程执行应替换外围 capability seam，而不是假装同世界包装 |
| `dsh-fs/src/index.ts`、`dsh-subprocess/src/index.ts` | 稳定目标身份、processPath/hostPath 映射与子进程 argv/cwd 必须在同一执行世界；跨界路径不能仅按字符串替换 |
| `src/host-runtime.ts:33–40,84–102` | snapshot 验证运行中 Node 身份/版本；launch 保持策略一致性，full 不满足则在 spawn 前失败。当前保护应保留 |
| `dsh-subprocess-local/README.zh.md` | Windows 普通进程可由 Job 持有；支持探测失败有较弱 fallback，breakaway 在管理保证之外。full 的文件策略与 managed-range 的进程保证是两个维度，Job 不会把 partial 变成 full |
| 已安装包目录清点 | 有 fs-local/fs-sandbox、subprocess-local、sandbox-local/windows-acl；未发现已装的其他 Windows/full provider。没有搜索或排除世界上所有商业/上游后端 |

另外只读查阅 [Microsoft：Windows container isolation](https://learn.microsoft.com/en-us/virtualization/windowscontainers/manage-containers/hyperv-container)：process isolation 共享内核，Hyper-V isolation 使用独立内核；共享卷、pipe、端口会跨越隔离边界。该文档只支持架构差异判断，不证明当前机器具有功能、镜像、运行许可或兼容 DSH provider。

## 3. 重要发现

### WF-01 / P1：当前默认 provider 不满足已确认 full 前置

**已证实。** 触发条件：Windows 默认 sandbox-local + 当前 full patch。影响：即使装包/审批/UI全部就绪，真实 npm 任务仍会被正确阻断。ACL 的对象别名限制是能力缺口，不是修改 enforcement 字符串可解决的问题。

最小修正要求：部署者提供有来源、版本及实际策略证据的同世界 Windows/full provider，或先单独完成其有界可行性设计。未知前不进入 R-T05，不通过修改依赖、放宽 ACL/令牌、关闭 full 或手动绕过 launch 追求成功。

### WF-02 / P1：把远程 Windows / 容器当 runnerCommand 的快捷替代不符合当前接口

**接口冲突已证实；具体替代后端的可行性待验证。** 触发条件：仅将执行命令移入容器/VM，发现与预览仍读取宿主项目、Node/npm，或让本地 subprocess 只管理 docker/连接器根进程。影响：计划路径/文件身份/版本可能与实际执行不一致；CLI退出不证明客体任务范围为空，源项目修改和报告也可能对应不同副本。

最小修正要求：若选择跨世界方案，先在设计中明确整个 DSH 运行于哪个 Windows 世界、fs/Node/npm/批准/进程句柄如何保持同一身份，以及取消如何观察实际范围。需实证 Windows 语义、read-only/workspace-write 和支持的额外根策略；不能把 VM 边界本身当作客体内路径写限制。整套 DSH 移入 Windows VM 后，内置 windows-acl 仍为 partial，VM 本身不会更改它的能力语义。Linux 容器不能替代 Windows 必验。

## 4. 候选比较与减法建议

| 候选 | 判断 | 进入条件/成本 |
|---|---|---|
| 原 Windows ACL runner + Job，重装/调配置 | 不接受为 full 方案 | 硬链接文件效果缺口仍在；Job只解决管理范围的一部分 |
| runnerCommand 指向任意 wrapper 并标 full | 不接受为能力证明 | 无实际实施证据，profile/失败语义也未必兼容；禁止作为捷径 |
| 有来源、可审核的原生同世界 Windows/full provider | **优先调查，尚未选定产品或实现** | 复用当前 fs/运行中 Node/子进程 seam，修改面最小；需逐项满足下表。当前已装包中未发现，不能承诺现成可用 |
| 新 AppContainer/受限令牌 + Job provider | 仅研究候选，不批准编码 | 单有令牌和Job不解决所有对象别名/文件效果问题；必须论证策略模型、链接/重解析与后代管道，不预设 full |
| 独立 Windows 容器/VM执行体系 | 暂缓，作为原生路线无解后的架构备选 | 完整外围 capability/身份/范围设计，资源、镜像、宿主许可和权限另行落实；不能只加一个CLI包装，也不自动改PRD“本地Windows”语义 |

不建设新的远程执行框架、数据库、调度系统、驱动或通用容器管理器；本轮也不把研究候选加入已批准实现任务。优先收集一个可信原生候选的能力证据，能否满足最小契约先判定，不能满足就明确停止，避免在未知后端上重装完整宿主。

## 5. 有界可行性验证交接（尚未执行）

这是现有 TC-04/05/06/11 与 R-T04～06 的前置证据清单，不新建一套 AC，不用静态断言取代 OS 验证。

| 必须回答 | 最小证据与拒绝条件 | 负责人 |
|---|---|---|
| 来源与接口适配 | provider包/commit/构建链；固定DSH/Cordis兼容、同实例服务图；full的含义与实际策略相符，不接受只返回字符串 | 部署者/实现者 |
| 同世界工具链 | mapped正在运行的Node 24.18.0、可信npm 11.16.0、规范cwd与文件身份一致；跨副本/未映射必须阻断 | 实现者/验证者 |
| 文件策略 | read-only拒绝文件副作用；workspace-write仅允许声明的根和合法temp，权限外写入/删除拒绝；硬链接、reparse、根变更及清理副作用纳入后端的策略论证与测试，不通过改威胁模型规避 | provider维护者/安全评审者 |
| 故障与启动 | preparation/runner失败fail closed，full不满足或策略改变零任务spawn；已可能启动但终态不明保持unknown，不重放到无约束后端 | 实现者/验证者 |
| Windows真实npm与管道 | 中文/空格/元字符完整argv、Windows npm/cmd语义、pre/main/post和stdout/stderr；受限后代pipe不可用时保留受阻，不改stdio后宣称原需求通过 | 验证者 |
| 取消/卸载 | readiness后取消、timeout、根先退与存活后代、通道故障；确认provider管理范围为空，未确认unknown；披露breakaway/fallback边界，不扩张为“杀死全机所有后代” | 验证者 |
| 真实旅程 | 固定Fork来源链及用户审批参与齐备后，依现有测试计划执行真实批准/拒绝/取消、双报告/renderer与卸载；嵌入Loader不替代UI | 部署者/用户/验证者 |

**优先下一步：** 在不动生产插件和宿主核心的前提下，进入 Windows/full 原生 provider 的有界可行性设计，先明确候选、文件效果机制和已有接口适配，再决定是否值得申请隔离探针/安装授权。当前只授权评审，未自动开展新后端实现或系统配置。若无可审核候选，应明确回报“现有组合无法完成”，不能默选 Linux、降低 full 或把另一轮自动测试当解决方案。

Phase=draft、ROADMAP不前移，AC-01～16仍未完整签署。WF-01/02保留为部署方案修正/验证条件，不否定此前DR-01/02的定点修复事实。
