# 第 6 步评语整改：R-T01/02 实施与开发复验

[实施历史](IMPLEMENTATION.md) · [设计 §7](../03-design/TECH_DESIGN.md) · [测试计划](../05-test-plan/TEST_PLAN.md) · [BRIEF](../BRIEF.md)

## 授权、来源与边界

用户明确“确认更新后的测试计划，进入 Feature 999 第 6 步，优先实施 R-T01/02”，随后要求继续。本轮按本项目 my-implement-code 及共享阶段契约执行；Profile=standard，增量维护既有产物、不重新渲染模板。有效需求为 PRD AC-15/16（并回归 AC-11），设计为 TECH_DESIGN §7.2/7.3、CODE_DESIGN F/G、DR-01/02 与已确认 TC-12/13。implement 场景 memory recall 返回空，未绑定或新增个人记忆。

本轮是同一助手实施与自检，不是第 7 步独立代码评审或第 8 步业务验收。未安装依赖、运行 test:package、启动交互宿主、配置凭据/连接模型、创建/推送 Fork、提权或修改宿主/ACL；不扩大运行策略，不改变 requireFullEnforcement。测试只使用自建临时夹具，真实 Git/Node 回归仍经原受限 provider。

## 文件级任务与实际结果

| 任务 | 实施文件与结果 | 状态与签署边界 |
|---|---|---|
| R-T01 / AC-15 | package engines 与 lock 根改为 Node=24.18.0/npm=11.16.0；依赖图/版本不改，无 preinstall 或全局 engine-strict | 代码已实施，精确声明一致性通过；不是安装兼容认证 |
| R-T01 纯规则 | 新增 src/toolchain.ts，config.ts 复用 npm 常量但保留完整 packageManager/integrity 语法，host-runtime.ts 复用 Node/npm 精确判断 | 不注入生产版本覆盖；mapped Node 身份、ctx.fs、hash/逐项 policy/审批/full 门槛不变 |
| R-T01 只读预检 | 新增 scripts/check-environment.mjs 与 check:environment；不依赖 dist/peers；严格 --npm-cli 绝对路径，Node 不匹配先失败 | 固定安全错误码/恢复建议、exit 0/1；无 npm 执行/spawn/写盘/自动修复 |
| DR-01 | 先 realpath 可信 CLI，后从规范 CLI dirname/../package.json 定位元数据，metadata 本身先 lstat 拒链接/目录；每文件 1 MiB，有界 handle 读取，检查文件身份/大小/时间 | 普通 CLI/别名及假别名包、metadata 链接、悬空 CLI、非法 JSON/UTF-8、超限/变化等回归通过；不宣称消除 TOCTOU/证明来源 |
| R-T02 / AC-16 | plugin/runtime-plugin 期望 root、process.execPath、可信 CLI 分别 realpath，实际返回严格比较完整路径/argv，不规范化 actual | Windows 原始路径和真实目录别名通过；[withheld] 断言保留，不改生产 MetadataReader |
| DR-02 测试输入 | tests/helpers/npm-cli.mjs 提供测试专用可信 CLI 参数；Windows 相邻默认，非 Windows 缺值记受阻；显式非法输入失败 | 环境变量不进产品 schema，不猜 PATH/Homebrew；非法输入不被 skip 吞掉 |
| 配套开发测试 | 新增 toolchain/environment/runtime-toolchain 测试，扩展 plugin/runtime-plugin；复用 config/host/project/runtime-policy/全量回归 | 纯函数/注入、真实 local fs、never-policy 集成、OS 限制证据分别标注 |
| 文档 | README 与安装手册增加精确门槛、源码预检、tarball 同等人工步骤及本轮结果 | scripts 不进 tarball，不暗示安装包可运行源码专用命令 |

预检接受可信 CLI 输入别名不等于允许项目配置链接逃逸。生产 src/host.ts、coordinator/runner/schema 和原 host 安全测试均未修改。预检通过仅证明当次 Node/npm 元数据匹配，不能替代 npm 分发可信链、审批、服务/world 或 full provider。

## 实际环境与命令证据

基线 Git HEAD=`a17f72372f9ccda1047b3b9ba21b942a0a56dc37`，本轮为其上的未提交工作树；PRD/设计/评审/计划已有前序修改全部保留。Windows x64，Node v24.18.0，npm 11.16.0，Git 2.55.0.windows.2；使用已有锁定依赖，没有安装。npm CLI 为部署环境已有 Node 相邻 npm/bin/npm-cli.js；实际 checker 不调用 npm --version 或执行该 CLI。

命令 cwd 均为 dsh-plus/mai：

| 实际命令/检查 | 结果 |
|---|---|
| npm run build | strict TypeScript 通过，退出 0 |
| node --test tests/toolchain.test.mjs tests/environment.test.mjs tests/runtime-toolchain.test.mjs tests/plugin.test.mjs tests/runtime-plugin.test.mjs tests/config.test.mjs tests/host.test.mjs tests/project.test.mjs tests/runtime-policy.test.mjs | 75 项：73 通过、0 失败、2 macOS 子项跳过，退出 0 |
| npm test（含 pretest strict build） | **167 项：164 通过、0 失败、3 跳过**，退出 0，约 10.9 秒 |
| node scripts/check-environment.mjs --npm-cli <已有可信绝对 npm CLI> | ENVIRONMENT_OK + 固定建议，退出 0；非 provenance/执行授权 |
| node scripts/check-environment.mjs --npm-cli relative-path | ENV_ARGUMENTS + 固定恢复建议，退出 1 |
| npm pack --dry-run --json --ignore-scripts | 退出 0，35 文件；仅 README/package/patch/dist（新增 toolchain.js/.d.ts），无 scripts/tests/docs/node_modules；未创建或安装 tgz |
| 自建 preflight/runtime-alias/plugin-alias/toolchain-runtime 临时目录收尾检查 | 无残留；仅清理自建 root/别名，不跟随链接删除系统目标 |

三项 skip：原 confined descendant readiness 的固定 spawn EPERM（仍非通过）；新增 discovery/runtime 两项 macOS 原生 /var、/private/var 别名因当前 Windows 缺平台。Windows 真实 junction 别名和文件链接正负例均执行通过。测试不会因未知 provider 错误而 blanket skip；不降权限门槛，也不使用无约束后备重试。

测试证据分层：

- 纯规则：真实 manifest/lock/编译模块一致；Node 匹配/不匹配及声明/integrity 完整语法。
- 预检 I/O：仅提供 lstat/realpath/open(r)/stat/read/close 的能力接缝审计；脚本源码无 spawn/写调用，CLI 合成内容若执行会抛错但未被执行。稳定性变化是注入证据，不冒称并发压力/无 TOCTOU。
- 独立源码副本：仅 package.json 与 scripts，无 dist/peers，真实子进程运行固定 checker，成功/失败退出码与固定诊断符合预期；子进程是测试启动 checker，不是 checker spawn。
- runtime-toolchain：真实 ctx.fs 与生产 snapshot，策略为明确测试接缝，使用假 CLI 只核验拒绝/摘要，不执行；不当作真实 npm 正例。
- runtime-plugin：真实服务与 never-policy 拒绝，合成 agent，无 UI/model-loop 或真实 allowed-once 证据。

当前没有第二个真实 Node 不匹配运行环境；Node mismatch 证据是纯规则与 checker 参数接缝，不伪造 process.version，不冒称完整 TC-12。原 Windows 读取越界/非文件/配置链接拒绝与 full/policy 零 spawn 通过全量回归，不等于真实宿主业务旅程签署。

## 基线摘要（SHA-256）

摘要只标识本轮文件，不证明来源或字节级可重现构建。

| 文件（包根相对） | SHA-256 |
|---|---|
| src/toolchain.ts | C0A453712A5C7A25F3F13F9D7EE5DABD7FF812F902A793791A3B805BC4858725 |
| src/config.ts | ACD8A5A2560562FEA06A3D8536D3D59823161A78C205A05C82A47EEA8BC5EB5C |
| src/host-runtime.ts | 034FD8614C058DD5CDC88DF7175770C628BBD63CD0EC1103E1A55B171149FE72 |
| scripts/check-environment.mjs | 30F761F38CF78A79BE59DD99C4C96C1556E79131A05D6FE7B3D3F25F261CF568 |
| package.json | 55D4116B42B214807F4E61D2113413396A8BAC851934E3F58E710D56AADCEF84 |
| package-lock.json | 17825C56E90E52D5BF733886826736486F1E4DC17992A39E89B9261288B157C1 |

## 结论与下一步

R-T01 与 R-T02 的源码/测试/文档整改已完成并通过当前 Windows 可执行开发回归；**不是 AC-15/16 或第 6 步整体验收通过**。M1 尚缺固定 Fork/来源与完整真实基线，M2/UI/full/npm/后代仍待验，M3 不可签署。

- R-T03：用户/部署者补 Fork 身份、URL/固定 commit、创建/推送权限及来源输入；不编造来源，不自动创建 Fork。
- R-T04：固定 Fork 干净构建、依赖图/装包/实际入口需安装/联网/交互授权。本轮旧 tarball 1/1 仅为历史；生产版本模块改变后须另获授权复验新包。
- TC-12：真实 Node 不匹配环境及固定宿主 allowed-once/npm 正例仍待补，不以注入替代。
- TC-13：macOS 真别名与合法精确 npm 输入，分别执行元数据和完整 runtime 子项；Windows 不能替代该证据。
- R-T05/06：真实审批参与、full provider、Windows npm/pre/main/post/后代及 renderer 仍未关闭，不降级绕过。

本轮暂停第 6 步，返回实施产物供用户决定后续代码评审；未经用户确认不自动跨第 7/8 步。历史 ACCEPTANCE blocked、Phase=draft 与 ROADMAP 保持。
