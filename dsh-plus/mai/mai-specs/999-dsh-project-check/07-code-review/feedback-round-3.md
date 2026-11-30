# 第三轮评语整改：runner 诊断与交付摘要

## 范围与依据

用户要求“再优化一轮”。沿用 standard Profile 和本作用域阶段契约，由同一助手顺序实施、自复评与局部验证，不冒称独立第三方审查。需求唯一源为 [PRD](../02-prd/PRD.md)，相关既有用例为 TC-04/05/11～13；本次不修改需求、设计、TC/AC、Phase 或 ROADMAP。

本轮范围：`tests/runner.test.mjs`、`docs/delivery-status.md`、根/插件 README 导航及当前验收记录的续验入口。本仓库原有大量未提交/未跟踪整改，本轮保留，不以 HEAD 冒充完整交付身份。

## 实施

1. 四个有限 direct-Node runner 正例增加稳定唯一名称 unicode/nonzero/overflow/redaction，避免同为 passed/0 的用例难以区分。
2. 为状态、退出码与时间事实断言增加白名单 JSON 消息。只包含 status/reason/exitCode/durationMs/mode/enforcement/outputIncomplete/truncated；不序列化日志正文、路径、argv、异常和完整对象。新增回归断言验证扩展字段及合成敏感值不进入该消息。仅限当前固定合成夹具，非通用项目脱敏接口。
3. 增加一页当前交付状态和有序补验清单；历史记录不重写。根入口缩短为当前结论和明确链接。

没有生产源码、依赖、生命周期、权限、超时、并发、预期状态或 skip 条件变更。五秒有限任务 deadline 和一秒超时测试均保持原值。

## 实际验证

工作目录：`dsh-plus/mai`，Windows x64；Node v24.18.0 / npm 11.16.0，使用已安装依赖。显式运行 Node，避免 npm pre/post hooks。

| 顺序 | 命令 | 结果 |
|---|---|---|
| 修改前 | `node node_modules/typescript/bin/tsc -p tsconfig.json` | 退出 0 |
| 修改前 | `node --test --test-reporter=tap tests/*.test.mjs` | 退出 0；170/167 pass/0 fail/3 skip；runner 11865.3482 ms |
| 修改后 | `node node_modules/typescript/bin/tsc -p tsconfig.json` | 退出 0 |
| 修改后 | `node --test --test-reporter=tap tests/*.test.mjs` | 退出 0；171/168 pass/0 fail/3 skip；runner 12064.16 ms |

修改后构建及测试时间：2026-11-27T06:46:05.4306471Z～2026-11-27T06:46:23.3789143Z。四个真实受限正例耗时分别为 1510.1294 / 1203.2215 / 1670.0181 / 907.0904 ms。新增一项诊断白名单回归通过。三项 skip 仍是两项原生 macOS 与后代 spawn EPERM，不计通过。

修改后 TAP 在 PowerShell 中捕获，以 LF 连接各行、不加末尾换行，UTF-8 SHA-256：`2db9f0ceeaee4304d8582c275b0e4a8332057f71a1860fe222bf38ab89303bc3`。原始 TAP 仅在终端内存，不宣称留存 raw 日志。被测 `tests/runner.test.mjs` SHA-256：`f8e01d2f1354be711dbca538be5bc59ac10c05813086b19097e06f3048862c2b`；不是完整源码快照或发布归档。

## 自复评结论

**本轮小范围改动可保留；不作发布或整体验收通过建议。** 已核对 runner 的启动、计时、取消、终态分类调用路径：本轮只消费结果生成测试断言消息，不改变生产结果或调度。白名单回归使用额外字段与正文哨兵，严格比较输出键和值，避免未来 result 扩展自动泄露到失败诊断。没有把 raw stdout/stderr 加入断言消息，也未修改断言期望来消除红灯。

历史间歇失败本轮没有复现，根因仍未确定；不因两次全量通过关闭。当前生产包字节未更改，但 README 修改会影响未来 tarball；本轮没有重新打包安装，不把 2026-11-26 的包测试说成修改后新包验证。

## 保留阻塞

- B-01：真实用户批准/展示、真实成功 npm 及取消报告旅程。
- B-02：当前 Windows 默认 provider partial 与 full 要求冲突；真实 npm 生命周期/argv、后代 EPERM。
- B-03：固定 Fork 本地来源→构建→装配→实际入口及交付引用缺失。
- 原生 macOS 与历史 runner 间歇失败仍开放。

未安装依赖、运行 hooks、启动 CLI/Web/模型、访问凭据、放宽沙箱、提交推送或发布。TC-01～13 和 AC-01～16 签署不变，Phase=draft。下一优先动作是落实可信 Windows/full 候选或由用户评审决定支持范围，而非继续无前置条件试跑。
