# Feature 999：授权隔离克隆核验（网络受阻）

[BRIEF](../BRIEF.md) · [前轮公开来源记录](fork_source_recheck.md) · [公开来源清单](../../../docs/host-baseline.json) · [宿主复现说明](../../../docs/host-reproduction.md)

## 授权与结论

用户明确允许：“在仓库外的自有临时目录联网克隆该 Fork，仅核验固定 commit、锁和源码布局，并自动清理；不安装依赖、不运行 hooks、不启动宿主。这将补齐本地 Git 来源证据，不自动进入第 8 步。”

**两次隔离克隆连接失败后，用户再次明确相同授权，第三次尝试超时；三次均未获得可用本地仓库。** 因此本地 commit 可达性、祖先关系、Git blob 摘要和源码布局检查均未进入，不能宣称已补齐本地来源证据。前两次 finally 清理成功；第三次初始清理 EPERM，后续精确核对残留并补清理成功。最终本轮全部自有临时根已不存在。当前暂停，不继续重试、不安装、不进入第 8 步。

有效需求/设计仍为现有 PRD AC-14、TECH_DESIGN §7.1/7.5 R-T03/04 与 TEST_PLAN TC-11；本轮只实施已授权的源码获取子项，不改需求、测试预期、Phase 或 ROADMAP。

## 隔离措施与实际调用

- 每次使用 Node mkdtemp 在 OS 临时目录创建唯一 `dsh-fork-source-` 根，先断言其在作业仓库之外；只清理本次实际创建的根。
- 只访问用户提供的 `https://github.com/gonggang1983/deepseek-harness.git`，没有更换镜像、降级 TLS 或修改代理/ACL/权限。
- clone 使用 `--no-checkout --filter=blob:none --single-branch --branch master --no-tags --template=`。读取 master 历史仅用于验证设计固定 commit 的可达性，**不把 master 当设计基线**；未 checkout，也未执行宿主脚本。
- Git 子进程专用配置：core.hooksPath 指向本次空 hooks 目录，credential.helper 为空，core.fsmonitor=false、core.autocrlf=false、submodule.recurse=false。子进程排除继承的 GIT_* 覆盖，禁系统/用户 Git 配置与交互凭据提示，设置 GIT_LFS_SKIP_SMUDGE；不修改用户 Git 配置，不读取凭据。
- clone 成功后原计划只读执行 remote get-url、rev-parse、cat-file、merge-base、show、ls-tree，从 Git 对象核验固定 commit/7 个公开文件摘要/CLI 与原生构建入口等布局；**本轮这些命令均未执行**，没有用猜测路径或旧 raw 文件替代。
- 执行包装为前台 inline Node，未写入/运行宿主内的探针或其他文件；没有后台宿主进程。

## 实际结果

本轮环境：Windows x64，Git 2.55.0.windows.2、Node v24.18.0；作业仓库 HEAD 仍为 `a17f72372f9ccda1047b3b9ba21b942a0a56dc37`，保留既有工作区修改。目标固定 commit 仍为 `39163dd30f703a79079e2d2446545cff3c453738`。

| 尝试 | 实际 Git 退出码 | 固定错误摘要 | 后续核验 | 清理 |
|---|---|---|---|---|
| 1，结束于 2026-11-24T10:04:37.071Z | 128 | Recv failure: Connection was reset | 未执行；包装退出 1 | 自有临时根递归移除，存在性检查为 false |
| 2，结束于 2026-11-24T10:05:58.254Z | 128 | Failed to connect to github.com:443 after 21084 ms: Could not connect to server | 未执行；包装退出 1 | 新建自有临时根递归移除，存在性检查为 false |
| 3，再次授权；临时根创建于 2026-11-24T10:09:19.7633444Z | null，未正常退出 | spawnSync git ETIMEDOUT；工具报告超时 | 未执行 | 初次 EPERM；于 2026-11-24T10:16:39.1138557Z 补清理并确认根已不存在 |

第二次是第一次失败后的有界重试，URL、配置和权限边界保持相同。随后用户再次明确同一授权，第三次只在命令级增加 http.version=HTTP/1.1，保持相同 HTTPS 来源与 TLS 校验，不改用户配置。第三次超时，finally 尝试清理时 EPERM；复查精确自有根仅剩空 empty-hooks，按该根命令行筛选未发现匹配 Git 进程，验证子目录确实为空后分别移除子目录/根，存在性检查为 false，按本轮前缀复查无残留。未宽泛结束 Git/node 进程，没有提权解决占用。此后停止，不进行第四次尝试。清理只针对三次各自 mkdtemp 返回的已识别路径，未删除个人目录/其他未知临时目录。没有包安装、构建、hooks、原生脚本、宿主启动、模型连接、提交/推送或权限扩大。

## 证据更新与交接

更新 host-baseline.json 的本次克隆尝试/失败/清理字段；`localGitReachabilityVerified` 仍为 false，deliveryRef/Commit 仍未完成，artifacts 仍为空。前轮公开 HTML/raw 文件证据保留原时间与范围，不冒称本次 clone 证据。

同步复现说明与 BRIEF，未重跑 npm test/build 或装包；本轮没有产品功能变更，前轮 168/165/0/3 仍为历史开发测试结果，不是本次测试通过数。来源核验失败不表示该固定 commit 不存在或 Fork 配置错误，只说明当前执行环境到 GitHub 的此次 Git HTTPS 连接受阻。

后续在网络可用时，可在相同授权范围内重新安排一次隔离获取；不应通过关闭 TLS、提权、使用个人凭据或替换来源绕过。成功获取后才执行本地来源检查。安装依赖、运行 lifecycle/原生构建或启动宿主仍须另获授权；AC-14/TC-11/B-03 和完整验收继续未签署。
