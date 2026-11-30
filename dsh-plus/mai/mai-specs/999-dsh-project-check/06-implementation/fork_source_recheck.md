# Feature 999：R-T03 公开来源与根入口增量

[BRIEF](../BRIEF.md) · [设计 §7.1/7.5](../03-design/TECH_DESIGN.md) · [TC-11 / AC-14 映射](../05-test-plan/TEST_PLAN.md) · [宿主复现说明](../../../docs/host-reproduction.md)

## 授权、来源与范围

第 7 步 R-T01/02 修复复评完成后，用户要求“继续”，同意先落实 Fork 输入，并明确表示尚未创建。助手说明手动创建及只读核验边界，用户随后提供 `https://github.com/gonggang1983/deepseek-harness`，并在文档校验工具调用被取消后再次要求“继续”。本轮按已说明的范围核验公开来源、补入口/清单/复现说明；不把 URL 或继续解释为克隆、安装、原生构建、创建/推送分支、连接模型或启动宿主授权，不开展第 8 步。

沿用 standard Profile 与现有有效 PRD/AC，依据 TECH_DESIGN §7.1/7.5 的 R-T03、必要设计复评和 TEST_PLAN TC-11；路径使用 FEATURE_LAYOUT.json。加载本作用域 my-implement-code、共享 stage-contracts、FEATURE_PROFILES；此类实现配套说明使用设计指定的文件名/结构，无另选 PRD/设计模板。memory recall(scene=implement) 返回空，无新长期偏好，不创建记忆。没有独立第二人复核。

## 产物与任务状态

| 交付 | 实际结果 |
|---|---|
| 仓库根 README.md | 新增首页导航：Fork、插件、SDD、手册、来源清单和历史 blocked；安装前明确精确 Node/npm |
| docs/host-baseline.json | 新增公开来源/观察 HEAD/固定目标、7 个固定文件的响应字节摘要及字节数、插件 HEAD+dirty、锁摘要；未知交付 commit/ref 为 null，制品为空，runtime 均未验证 |
| docs/host-reproduction.md | 新增唯一详细维护点：固定 checkout/锁字节、已核对 build/dsh 脚本与分阶段候选命令、lifecycle/原生依赖风险、同依赖图/独立 profile/full/审批与卸载门槛 |
| 插件 README / 原安装手册 | 链接上述单一说明；区分已有宿主部署示例和新 Fork 干净复现；明确文档不在 tarball |
| R-T03 整体 | **部分完成**：公开来源与导航可确定部分完成；交付引用、完整源码交付及实际独立复现未完成，不签署 AC-14/TC-11/B-03 |

Fork 公开页 HTTP 200，repository_nwo 为 gonggang1983/deepseek-harness，forked-from 指向官方 deepseek-ai/deepseek-harness。只读 ls-remote 观察 HEAD/master=`4b399c39a6d1479cd84ca591b4d7c88e24d38a96`，与设计固定 `39163dd30f703a79079e2d2446545cff3c453738` 不同。**没有把 master 当基线或自动升级。** Fork namespace 下可读取固定文件，不把它当本地可达性/祖先关系证明或已固定远端交付分支。

固定 package.json 显示 version=0.2.2-rc.3、packageManager=pnpm@11.28.5、Node>=24.9.0，build=`tsx scripts/build.ts`、dsh=`node --import tsx/esm apps/cli/src/bin.ts`、postinstall=`node scripts/install-lefthook.mjs`。同时读取 workspace、README、build 和 CLI bin/args；lefthook 脚本页面输出被截断，仅据所见识别写 hooks/Git 配置风险，**不称已完整审阅全部 lifecycle 或批准执行**。宿主 Node 范围不扩展插件 Node 24.18.0/npm 11.16.0 的精确门槛。

## 实际操作与结果

运行环境：Windows x64；本轮实际 node --version=v24.18.0、npm --version=11.16.0；仓库 HEAD=`a17f72372f9ccda1047b3b9ba21b942a0a56dc37`，已有工作区修改保留。来源观察时间为 `2026-11-24T09:07:50.071Z`；公开清单不保存本机绝对路径/完整配置/凭据。

| 操作 | 结果与证据边界 |
|---|---|
| GitHub repos/commit API GET | 均 403 rate limit；不计核验成功，不使用凭据绕过 |
| 公开 Fork HTML GET + 内存匹配 | HTTP 200；repository_nwo、forked-from 关系匹配 |
| git -c credential.helper= ls-remote --exit-code https://github.com/gonggang1983/deepseek-harness.git HEAD refs/heads/master | 退出 0；读取两 refs，禁交互凭据提示，不 clone/fetch/push |
| 固定 commit raw 文件 HTTPS GET | package、README、workspace、build、CLI bin/args 可读；对响应原始字节内存计算 SHA-256，没有下载/执行宿主源码 |
| 第一次 inline Node hash 探针 | 退出 1；两个 package 文件摘要一致后，读 Fork lock 超时；不隐藏失败 |
| 第二次 inline Node hash 探针 | 退出 0；7 请求成功，Fork/上游 lock 各 1260013 字节、同 SHA-256；额外5个文件记录摘要。package 的两请求为前一次成功证据 |
| 猜测 packages/host/home-paths/src/index.ts raw GET | 404；未用作 DSH_HOME 实现证据。独立 DSH_HOME 是设计门槛，args 源码说明了其 profiles 目录，真实初始化仍待验 |
| 首次本地文档/清单检查工具调用 | 用户取消，无结果；不计已执行，通过后续用户“继续”重新运行 |
| 重跑 inline Node 本地文档/JSON 检查 | **退出 0**；4 份入口/说明 UTF-8、相对链接、代码围栏语言/文件名通过；来源 JSON 的固定/观察 commit 不混淆、未完成字段/engines/本地锁摘要一致 |
| 5 个上轮受审文件 SHA-256 比较 | checker、environment 回归、toolchain、config、host-runtime 均与第 7 步指纹一致；本轮不改产品源码/测试/锁 |
| npm pack --dry-run --json --ignore-scripts | **退出 0，35 文件**；docs/scripts/tests/node_modules 不入包，包根无 tgz；仅清单检查，非安装/新制品来源证据 |
| node .agents/skills/my-create-feature/scripts/validate-feature.mjs --feature mai-specs/999-dsh-project-check --artifact code-review | **退出 0**；valid=true、issues/warnings 空，仅路径合法性 |
| git diff --check | **退出 0**；有既存 Windows LF→CRLF 提示，未改 Git 配置或批量转换换行 |

7 个固定文件摘要详见来源 JSON；其中 package 与 lock 逐字节摘要对比上游一致，其他文件没有执行上游比对（null），不推论完整树相同。宿主锁 SHA-256=`f24382753b03786b280ebe8d4cb87e04fa6eb9cad589a9047d9ad1953ab64c7f`；插件本地 package-lock SHA-256=`17825c56e90e52d5bf733886826736486f1e4dc17992a39e89b9261288b157c1`。

本轮仅文档与公开来源，不重跑 npm test/build；最近 168/165/0/3 是第 7 步历史开发证据，不写成本次测试结果。没有运行文档中的 clone/install/build/start 示例，没有执行宿主脚本、模型请求、权限扩大、个人配置读取、提交或推送；未产生临时 checkout 或宿主进程，无相应清理对象。

## 下一步与暂停点

下一步先申请在作业仓库外自有临时目录只读获取固定 Fork 的授权，核查 Git commit 可达性、锁与源码布局；不以获取授权覆盖安装/原生构建/连接模型/交互启动。随后按 R-T04 门槛逐步补安装、实际构建、插件交付快照和同依赖图证据。引用 null 不能用于验收，不能只凭版本相同或哈希完成 AC-14。full/npm/后代、真实 UI、macOS TC-13 等旧阻塞保留；PRD/设计/测试计划及验收历史不改，Phase=draft、ROADMAP 不前移。
