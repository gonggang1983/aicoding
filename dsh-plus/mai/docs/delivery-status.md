# 当前交付状态与最短补验路径

> 当前摘要；历史轮次以各自证据为准。需求唯一来源仍为 [PRD](../mai-specs/999-dsh-project-check/02-prd/PRD.md)，完整签署见 [ACCEPTANCE](../mai-specs/999-dsh-project-check/08-acceptance/ACCEPTANCE.md)。本页不新增或降低 AC。

## 结论（2026-11-27）

**开发增量可局部验证，整体验收 blocked，非发布就绪；Phase=draft。** 13 条 TC 中 0 条完整签署、6 条部分通过/待核验、7 条受阻；16 条 AC 均未完整签署。本轮未改变签署状态。

| 能力/交付 | 已有证据 | 不能推导出的结论 |
|---|---|---|
| 发现、冻结预览 | 真实 Cordis/fs、Loader 局部集成 | 不证明交互 UI 展示或批准成功 |
| 拒绝、取报告、卸载 | 2026-11-26 当前 35 文件包离线安装/Loader 1/1；复用既有 peers | 不证明干净 Fork 装配或批准执行 |
| 精确环境要求 | engines、纯规则、预检和运行门槛一致：Node 24.18.0/npm 11.16.0 | 版本匹配不证明来源可信或 full 可用 |
| 路径别名 | 期望路径已 realpath；Windows 别名回归 | 不证明原生 macOS `/var` 别名通过 |
| 当前自动化 | 2026-11-27 strict build；171 项，168 通过、0 失败、3 跳过 | 跳过不是通过；复跑绿不关闭历史间歇失败 |
| 根入口与自有 Fork | 根导航、Fork URL、固定源码文件/锁摘要 | 不证明交付引用、完整 Git 树、构建和启动来源链 |

本轮仅修改 runner 测试可诊断性与交付文档，不修改生产实现、依赖、策略或超时。[本轮实施/自复评及命令](../mai-specs/999-dsh-project-check/07-code-review/feedback-round-3.md)。历史装包证据不自动代表本轮修改后的 README 包字节，未重新装包。

## 使用者最短入口

1. **先核对可行性，不先安装：** 当前 Windows 默认 sandbox-local/windows-acl 只有 partial，而部署要求 full。这一组合会正确拒绝执行；重装、只改 runnerCommand 或在 VM 内重装相同 provider 不能解决。[能力评审](../mai-specs/999-dsh-project-check/04-design-review/windows_full_recheck.md)。
2. **仅查看开发增量：** 阅读 [插件 README](../README.md) 和 [安装手册](dsh-project-check-install-and-usage.md)，区分发现能力与执行能力。不要降低 full 门槛试跑项目脚本。
3. **从零宿主：** 使用 [固定 Fork 复现说明](host-reproduction.md)。目前是分阶段候选说明，尚非完整实测成功流程；装配命令和实际制品仍待补，不能复制默认 master 冒充固定基线。
4. **需要继续验收时：** 按下面顺序补齐，不把嵌入式 Loader、协议替身或 direct Node 当作真实 npm/UI 旅程。

## 按顺序关闭的阻塞

| 顺序 | 下一动作 | 完成标准 | 当前状态 |
|---|---|---|---|
| 1 | 决定 Windows/full 路线 | 提供有来源、接口适配与实际文件策略证据的同世界兼容 provider；没有可信候选则停止安装，回需求/设计评审决定平台或范围 | 未有可验收候选；不能默改 Windows 必验 |
| 2 | 冻结交付身份 | 固定 Fork ref/commit 与插件完整交付 commit 或审核快照，含未跟踪文件；干净获取可核验 | Fork 获取网络受阻；交付身份未冻结 |
| 3 | 干净装配和启动 | 经授权的独立依赖安装/原生构建/profile；补实际装配命令，记录产物摘要、模块解析/服务实例与实际入口 | 未完成；不得复用既有 peers 称从零复现 |
| 4 | 最小真实成功切片 | 同一固定宿主中发现→预览→用户单次批准一项真实 npm 任务→双格式报告取回→卸载四工具；记录命令、任务/run 标识、执行事实和展示证据 | 未完成 |
| 5 | 拒绝与取消旅程 | 新预览真实拒绝且 pre/main/post 零启动；另一次 readiness 后取消，确认受管后代范围，取部分报告后再卸载 | 只有局部拒绝证据；后代 EPERM 未关闭 |
| 6 | 其余原 TC/AC | Windows npm argv/lifecycle、renderer、原生 macOS、并发/重启、完整报告及无写盘观察 | 沿用现有测试计划，不凭本页签署 |

步骤 1 若无可信候选，应明确回报“当前固定组合无法完成”，而不是反复 clone、安装或新增无关架构。改变支持平台/full 语义属于用户决策，必须先评审并同步需求、设计与测试，不能由实施偷偷调整。

## 历史间歇失败如何处理

2026-11-26 有限 direct-Node 正例出现一次失败；后续通过没有定位根因。本轮四个正例改为唯一名称（unicode/nonzero/overflow/redaction），状态断言失败时携带白名单事实：status/reason/exitCode/durationMs/mode/enforcement/outputIncomplete/truncated。不输出 stdout/stderr、路径、argv、原始异常或完整 result。此诊断仅用于固定合成夹具，不作为任意项目内容的通用脱敏器。

下次若失败：先保留具体用例名和这些事实，区分 TIMEOUT、启动失败、未知终态与普通非零；再做有界定点复核。不得自动重试到绿、增加 deadline、改为串行或跳过失败来关闭问题。本轮同默认并发通过只记为新证据，间歇失败仍开放。

## 操作边界

本轮没有新依赖安装、生命周期 hooks、宿主 CLI/Web/模型启动、凭据读取、权限放宽、提交推送或发布。后续执行这些动作必须落实相应范围和授权；不要求提供密钥。测试用自有临时夹具不等于真实业务项目，测试通过不等于业务验收通过。
