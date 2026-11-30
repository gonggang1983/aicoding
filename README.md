# AI Coding 作业与 dsh-project-check

本仓库包含课程作业；当前插件项目为 **Feature 999：dsh-project-check**，代码位于 [`dsh-plus/mai/`](dsh-plus/mai/)。插件发现 Node.js 项目检查入口，在宿主真实批准后执行选定 npm scripts，并在会话中返回 Markdown/JSON 报告；首版不导出报告文件。

**交付状态：开发增量，非发布就绪。Phase=draft，整体验收 blocked，未结项。** 2026-11-27 strict build 与全量回归：**171 项，168 通过、0 失败、3 跳过**。本轮增加 runner 安全诊断，未放宽超时、并发或权限；历史间歇失败仍待定位。此前 2026-11-26 的 35 文件包离线安装/Loader 1/1 只证明局部装卸和拒绝旅程，不是干净宿主或真实批准执行证明，本轮未重新装包。TC-01～13 仍为 **0 项完整签署、6 项部分通过/待核验、7 项受阻**。先看[一页交付状态与最短补验路径](dsh-plus/mai/docs/delivery-status.md)，再按需查阅历史证据。

## 从这里开始

| 内容 | 入口 |
|---|---|
| 当前能力、证据边界及下一步 | [一页交付状态](dsh-plus/mai/docs/delivery-status.md) |
| 自有 DSH Fork（宿主源码，与插件分开维护） | [gonggang1983/deepseek-harness](https://github.com/gonggang1983/deepseek-harness) |
| 插件源码与开发说明 | [dsh-plus/mai/README.md](dsh-plus/mai/README.md) |
| 固定宿主来源与从零复现说明（详细步骤唯一维护点） | [host-reproduction.md](dsh-plus/mai/docs/host-reproduction.md) |
| 公开来源、锁摘要与尚未完成的交付身份 | [host-baseline.json](dsh-plus/mai/docs/host-baseline.json) |
| 插件安装、配置、四工具使用与卸载 | [安装使用手册](dsh-plus/mai/docs/dsh-project-check-install-and-usage.md) |
| SDD 当前进度与各阶段材料 | [Feature 999 / BRIEF](dsh-plus/mai/mai-specs/999-dsh-project-check/BRIEF.md) |
| 当前需求与验收条件（唯一需求源） | [PRD](dsh-plus/mai/mai-specs/999-dsh-project-check/02-prd/PRD.md) |
| 代码评审与修复证据 | [第 7 步复评](dsh-plus/mai/mai-specs/999-dsh-project-check/07-code-review/fix_recheck.md) |
| 当前第 8 步结论、续验证据与历史边界 | [ACCEPTANCE](dsh-plus/mai/mai-specs/999-dsh-project-check/08-acceptance/ACCEPTANCE.md) |

## 固定版本与当前来源边界

- 插件执行要求 **Node 24.18.0 / npm 11.16.0**，不是宽泛兼容承诺；部署前做手册中的只读工具链核查。
- 宿主目标沿用设计的 DSH **0.2.2-rc.3**、上游 commit **`39163dd30f703a79079e2d2446545cff3c453738`**、Cordis **4.1.0**；该固定宿主源码声明构建工具 **pnpm 11.28.5**。宿主用 pnpm 构建不代表插件支持执行 pnpm 项目。
- 用户已提供 Fork，公开页面确认其 forked-from 官方仓库。核查时 Fork `master` 为 **`4b399c39a6d1479cd84ca591b4d7c88e24d38a96`**，**不同于设计基线**，不能直接取默认分支构建并称为既定基线。
- 已只读核对固定 commit 下的公开文件及宿主锁摘要；累计四次隔离 clone 和一次固定commit浅fetch均受阻，已最终清理；最新refs查询成功但pack传输仍失败；本地 Git 可达性、交付引用及该 Fork 构建/启动仍未验证。插件还有未提交工作区修改，清单中的仓库 HEAD 不是本轮已交付插件 commit。
- 来源清单内的 null/空制品列表表示未完成事实，不可用于签署 AC-14。摘要只标识文件字节，不证明来源可信、可重现构建或当前进程来自该源码。

**已查明的能力前置冲突：** 当前已安装的Windows默认sandbox-local内置runner恒报partial，而部署要求full；不能靠重装或重复测试变为full。须先落实真实兼容的full provider，或由用户明确选择并评审平台/范围调整。不得仅配置自称full的runner、降低门槛或把Linux/macOS验证替代Windows签署。

## 操作边界

先阅读复现说明并落实隔离目录和授权。不要通过 npx 下载一个同版本 registry CLI 冒充 Fork 构建，不复用个人 profile、隐含宿主 peers 或临时 junction 来宣称“从零复现”。安装、执行 lifecycle/原生构建、模型连接及交互启动须分别审阅；不提交凭据，不关闭审批/沙箱，不降低 `requireFullEnforcement: true` 来使验证通过。
