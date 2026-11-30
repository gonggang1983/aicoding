# 固定 DSH Fork 来源与干净宿主复现

## 1. 适用范围与当前结论

这是 Feature 999 / R-T03 的宿主详细复现说明唯一维护点，关联 [PRD AC-14](../mai-specs/999-dsh-project-check/02-prd/PRD.md)、设计 §7.1、TC-11；插件安装/四工具使用见 [现有手册](dsh-project-check-install-and-usage.md)。[仓库根入口](../../../README.md) 与 [公开来源清单](host-baseline.json) 交叉引用本文件。

**公开来源文件已核验；后续获授权的隔离克隆因网络失败/超时受阻，尚无可用本地仓库，未完成干净宿主复现。** 前轮三次尝试见[隔离克隆记录](../mai-specs/999-dsh-project-check/06-implementation/fork_clone_recheck.md)；2026-11-25续试refs成功、第四次clone超时、固定commit浅fetch发生curl28，最终均清理，见[第二轮证据](../mai-specs/999-dsh-project-check/08-acceptance/evidence/feedback-round-2.json)。refs可读不等于pack传输或固定commit本地核验成功。本地 Git commit/锁/blob/布局核验未进入，不能用前轮 raw 文件证据冒充本地核验通过。 下文命令是对固定源码核对后的分阶段候选步骤，不是已执行成功的安装/启动脚本。安装 hooks/原生构建、独立 profile、依赖装配与 full 能力门槛未落实时，停在对应阶段，不一键继续。AC-14、TC-11、B-03 尚未关闭，不进入第 8 步签署。

## 2. 来源核验与不能混用的身份

| 身份 | 当前事实 |
|---|---|
| 官方上游 | https://github.com/deepseek-ai/deepseek-harness |
| 用户提供的自有 Fork | https://github.com/gonggang1983/deepseek-harness |
| 设计选定的固定 commit | `39163dd30f703a79079e2d2446545cff3c453738`；DSH 0.2.2-rc.3 |
| 本轮只读观察的 Fork HEAD/master | `4b399c39a6d1479cd84ca591b4d7c88e24d38a96`；**与设计 commit 不同，不作为自动升级** |
| Fork 关系 | GitHub 仓库页 HTTP 200，公开 HTML 标明 forked from deepseek-ai/deepseek-harness；git ls-remote 成功读取 HEAD/master |
| 固定文件 | Fork 固定 commit URL 的 package.json、pnpm-lock.yaml 与官方同 commit 的响应字节 SHA-256 分别一致；另读取 README、workspace、build、CLI 源码 |
| 尚未证明 | 本地 Git 可达性/祖先关系、交付分支/commit、完整树差异、源码→制品→实际启动进程链 |
| 插件身份 | 本仓库 `dsh-plus/mai`，HEAD `a17f72372f9ccda1047b3b9ba21b942a0a56dc37` 加未提交/未跟踪整改文件；单独 clone 这个 HEAD 不包含本轮完整实现 |

完整摘要、字节数与未完成字段在 host-baseline.json 中维护。GitHub API 本轮 403 限流，改用公开 HTML、只读 Git refs 及固定 raw 文件；固定文件可访问**不等于**该 commit 已被 Fork 分支固定。初次锁文件读取超时，第二次成功并与上游核对，不将失败请求计为验证通过。以上为公开文件核查阶段事实，当时未克隆。其后用户授权隔离获取：两次 Git HTTPS 连接失败，再次明确授权后第三次超时；尚未获得可用克隆。第三次初始清理 EPERM，复查后仅剩已确认的空 hooks 目录，补清理并于 2026-11-24T10:16:39.1138557Z 确认本轮目录均已移除。没有创建/推送分支或修改远端。

## 3. 精确工具链与生命周期风险

- 插件执行与当前开发组合：**Node 24.18.0 / npm 11.16.0**、Cordis 4.1.0、DSH peers 0.2.2-rc.3。宿主 package.json 的 Node >=24.9.0 不能放宽插件精确要求。
- 固定宿主 package.json 的 packageManager 为 **pnpm@11.28.5**。本轮仅查声明，未安装或运行 pnpm；后续记录实际使用版本。不要让未审阅的 Corepack/npx 隐式下载工具链，不修改全局 PATH/engine-strict。
- 固定宿主 `postinstall` 是 `node scripts/install-lefthook.mjs`，可能写 Git hooks/本地 Git 配置，不能把安装当纯读取。workspace 中允许 esbuild、lefthook、node-pty、koffi 和 subprocess-local 的相应构建；不是本项目无条件批准运行这些脚本。
- `pnpm run build` 实际映射到 `tsx scripts/build.ts`，涉及原生 addon、host/client、Web 产物及检查。禁用安装脚本可能使构建或 PTY 不可用；不得因为 import/help 成功就宣称交互能力可用。
- CLI 脚本为 `node --import tsx/esm apps/cli/src/bin.ts`。`pnpm dsh` 使用固定 checkout 的源码入口和已构建依赖，不是 registry CLI。禁止以 `npx @deepseek-ai/dsh` 或当前作业 node_modules 中的同版 CLI 代替来源链。

## 4. 门槛 A：授权后获取固定源码

由部署者先确定**本作业仓库之外、全新且独立**的隔离目录。以下仅为 Windows PowerShell 示例，替换 C:/REPLACE，尚未执行；不自动创建 Fork/submodule/vendor 或复用个人宿主目录。

```powershell acquire-fixed-fork.ps1
Set-Location 'C:/REPLACE/approved-empty-parent'
git clone --no-checkout https://github.com/gonggang1983/deepseek-harness.git dsh-host
if ($LASTEXITCODE -ne 0) { throw 'Clone failed; stop.' }
Set-Location './dsh-host'
$commit = '39163dd30f703a79079e2d2446545cff3c453738'
git cat-file -e "$commit^{commit}"
if ($LASTEXITCODE -ne 0) { throw 'Selected commit unavailable; stop without upgrading.' }
git checkout --detach $commit
if ($LASTEXITCODE -ne 0) { throw 'Checkout failed; stop.' }
$actual = git rev-parse HEAD
if ($LASTEXITCODE -ne 0 -or $actual -ne $commit) { throw 'Wrong commit; stop.' }
git status --short
if ($LASTEXITCODE -ne 0) { throw 'Status check failed; stop.' }
```

状态必须干净；同时核查 origin 与 Fork URL。固定 commit 不可用时回报，不自动改用 master、fetch 其他仓库或创建远端分支。部署者记录实际 checkout/delivery ref/commit；如果后续需要固定远端交付分支，另获创建/推送授权。插件源码同样须落实交付 commit 或可审核的完整源码快照/差异，包含当前未跟踪文件，不把当前仓库 HEAD 冒充完成交付。

核对锁的**Git blob 原始字节**与公开清单，不对 PowerShell 文本管道或被 CRLF 转换后的工作区文件误算后宣称上游变化。以下只在已获准的 checkout 中做只读核对：

```powershell verify-host-lock.ps1
node --input-type=module -e "import {spawnSync} from 'node:child_process'; import {createHash} from 'node:crypto'; const r=spawnSync('git',['show','39163dd30f703a79079e2d2446545cff3c453738:pnpm-lock.yaml'],{maxBuffer:4*1024*1024}); if(r.error||r.status!==0)process.exit(1); const h=createHash('sha256').update(r.stdout).digest('hex'); console.log(h); if(h!=='f24382753b03786b280ebe8d4cb87e04fa6eb9cad589a9047d9ad1953ab64c7f')process.exit(1);"
if ($LASTEXITCODE -ne 0) { throw 'Lock identity mismatch; stop.' }
```

清单摘要只针对所列字节，不证明整个依赖树可信。后续还应记录工作区锁/本轮实际安装使用的锁、变更原因与摘要，不能靠改锁消除安装失败。

## 5. 门槛 B：审阅安装与构建，再申请执行

前提：门槛 A 通过，可信 Node/npm/pnpm 均已核对；依赖获取、网络范围、缓存位置与生命周期执行范围获批。宿主应具有本次独立依赖图，不复用当前开发 node_modules、peer junction、个人 profile 或隐含全局包。

**第一阶段仅解析锁定依赖且不执行安装 hooks**。下面命令不是当前已获批操作；如遇需要脚本/缺缓存/网络授权不足，停止并回报，不能删除 frozen-lockfile/ignore-scripts 或自动 rebuild：

```powershell install-host-reviewed-stage.ps1
pnpm install --frozen-lockfile --ignore-scripts
if ($LASTEXITCODE -ne 0) { throw 'Dependency installation failed; stop.' }
```

接下来必须审阅实际依赖原生脚本、宿主 postinstall、所需编译工具/可选依赖并落实具体执行授权；本轮不提供“一律 pnpm rebuild”的快捷补救。仅当所需产物已按审阅结果准备且被授权构建，才进入：

```powershell build-fixed-host.ps1
pnpm run build
if ($LASTEXITCODE -ne 0) { throw 'Host build failed; never load stale artifacts.' }
```

分别在插件源码根按既有 [手册](dsh-project-check-install-and-usage.md) 做预检、固定锁安装和构建/打包；不修改其 npm 支持范围。宿主 pnpm 与插件 npm 分列，命令失败即停。记录每步 cwd 的脱敏标识、命令、退出码、实际工具链、锁摘要、产物相对路径和 SHA-256。host-baseline.json 的 artifacts 目前为空，不把历史 33 文件装包或本轮 35 文件 dry-run 填成新的 Fork 构建证据。

## 6. 门槛 C：插件与宿主同依赖图、独立配置

本阶段尚待 R-T04 实际装配，不能把下面检查清单当已交付的完整可执行安装脚本：

1. 将本次插件包按核实的 Fork workspace/profile 安装布局装配到隔离宿主。不能用 legacy-peer-deps 安装退出 0 代替 peer 兼容检查；具体路径/命令须按实际 layout 核对后在本说明补齐。
2. 分别以真实宿主和**安装后的插件入口**为解析起点，记录 Cordis 与 tools/fs/approval/subprocess/sandboxPolicy/sandbox 的实际模块解析、版本及实例；同版本但双份 Cordis/服务图也不能算通过。私人绝对路径只在经授权脱敏的环境证据中保留，不写公开来源 JSON。
3. 使用本轮独立的绝对 DSH_HOME 与全新 profile，不能读取/复用个人 profile、完整配置或凭据。需要模型服务时由用户在隔离环境安全配置；不索取或提交密钥，不输出 dump-config。
4. 按 [patch 示例](../cordis.patch.example.yml) 配置可信绝对 readRoot/nodeExecutable/npmCliPath，保持 `requireFullEnforcement: true`。CLI realpath/元数据门槛与现有只读预检一致。partial/none 必须阻断，不能降低要求求绿。

**Windows full 前置能力冲突（2026-11-25补核）：** 当前已安装sandbox-local 0.2.2-rc.3的源码及lib都将Windows默认唯一windows-acl报告为partial；这不是重装后会自动变成full的临时状态。当前full部署会正确阻断批准执行。必须先落实真实、可信且与fs/进程同执行世界相容的full provider；若改执行平台/支持范围，先由用户选择并评审设计，不默改Windows必验。仅配置runnerCommand会绕过内置探测并自报full，不作为能力证明；不降低requireFullEnforcement或修改依赖来求绿。已安装同版源码不冒充选定Fork commit核验。

## 7. 门槛 D：固定 Fork 的真实交互启动与验收

只有 A～C、full provider、交互/连接授权及用户审批参与齐备时才启动。以下是源码静态核实的**候选入口**，本轮没有实际执行。`--profile`/`--patch` 是启动器参数，必须在应用内部参数前；web 是固定 README 中的 profile。先将 DSH_HOME 指向本轮已登记且已安全准备的独立目录，不替换个人配置。

```powershell launch-reviewed-fixed-fork.ps1
$env:DSH_HOME = 'C:/REPLACE/approved-isolated-home'
pnpm dsh --profile web --patch 'C:/REPLACE/reviewed-project-check.patch.yml'
if ($LASTEXITCODE -ne 0) { throw 'Host startup failed; record the failure and stop.' }
```

profile 初始化、Web 参数/绑定地址、端口与模型连接范围仍须按本次实际环境核查；不因为上游默认说明就暴露服务或宣称真实会话已可用。不要用 --from-default-profile 重建个人配置，也不要换 registry 入口重试。此处不安排后台运行；如果后续另获授权使用后台进程，必须记录确切宿主 PID，提供仅针对已确认 PID 的停止命令，例如 `Stop-Process -Id <已确认宿主PID>`，不得结束所有 node。

同一次新基线依 [TEST_PLAN](../mai-specs/999-dsh-project-check/05-test-plan/TEST_PLAN.md) TC-11→TC-01/03/05 子项记录：发现/预览零项目脚本启动；独立新预览的一次真实批准成功 npm、真实拒绝零 main/pre/post 标记；readiness 后真实取消、同会话部分报告；最后卸载四工具、停止本轮宿主。JSON/Markdown、实际 npm/进程观察和来源链分层记录。先取取消报告再卸载，不用 Loader/never-policy 或协议 fake 替代真实 UI，不用根退出代替后代清空证明。

仅清理本轮登记的隔离目录/配置/进程，先处理已识别残留再删除自有资源；不删远端 Fork、个人 profile 或未知目录。把实际运行证据追加到既有第 8 步目录需要相应阶段授权。本轮没有开展此步骤。

## 8. 下一交接与明确待验

R-T03 现有产物是根导航、公开来源清单和经固定源码核对的分阶段说明；**交付引用与完整独立复现尚未完成**。用户已明确授权仓库外临时目录的仅源码联网克隆与自动清理；累计四次clone及一次定点浅fetch仍失败；本轮refs查询已成功但pack传输受阻，当前停止重复重试。网络可用后可在相同已授权范围安排获取和固定 Git 来源检查，不再把“缺获取授权”作为阻塞。安装/原生脚本/构建授权仍未包含，须另落实；先核验固定 Git commit 和插件交付快照，再补实测装配步骤与来源→制品→入口链，不自动推送或启动模型/UI。后续还需真实 full/npm/后代旅程、macOS 真别名及完整 TC/AC 签署，Phase 与历史 blocked 不变。
