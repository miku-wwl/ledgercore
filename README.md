# LedgerCore

LedgerCore 是一款 NZD 单币种模拟银行应用，用来学习 Java 全栈工程、复式记账与 PostgreSQL 交易一致性。它只处理模拟资金，不连接真实账户、银行或支付网络。

## 版本与学习入口

| 基线 | 内容 | 入口 |
|---|---|---|
| V2 产品 | 2026-12-03 产品冻结版使用 Shadcn Admin 前端，固定于 `26f58a17c6e4503a8b64f0612c1e7e1e819ce6c1`。 | [产品冻结 Release](https://github.com/miku-wwl/ledgercore/releases/tag/product-freeze-2026-12-03) · [对应 CI](https://github.com/miku-wwl/ledgercore/actions/runs/47054640696) |
| V2 教材与 E12 研究 | Round 4 教材 180 页。教材引用与 E12 `ACCEPTED_WITH_NONBLOCKING_LIMITATIONS` 固定在应用提交 `2c25ef459f2e49bcc1a8b237a1a652d7c205fbcd`。 | [V2 PDF](manual/dist/LedgerCore-V2-Enterprise-Banking-Reliability-Engineering.pdf) · [构建说明](manual/v2/README.md) · [出版清单](manual/v2/PUBLICATION-MANIFEST.md) · [E12 Source Freeze](docs/v2/E12-SOURCE-FREEZE.md) |
| V1 历史基线 | P0–P6 的应用验收与 46 页教材，固定应用源码为 `484b9ad1c70ba052849ee1a40e15e35b6d888c12`。 | [V1 PDF](manual/dist/LedgerCore-Enterprise-Java-Fullstack-Engineering.pdf) · [构建说明](manual/README.md) · [P0–P6 工程状态](backend/docs/engineering/IMPLEMENTATION-STATUS.md) |

产品冻结晚于 E12，并包含前端、恢复流程与测试调整。引用 E12 的样本、实验条件或结论时，请使用其固定源码与原始证据。[Round 4 验收与限制](docs/v2/E12-ACCEPTANCE.md)、[实验入口](docs/v2/REPRODUCE.md)和 [evidence](evidence/) 记录了该基线的适用范围。

## 业务范围

个人银行包括注册登录、模拟账户、初始资金、内部转账、账本、交易历史、持久幂等和余额对账。V2 加入组织账户、支付审批、批量薪资、清算模拟器，以及用于查看异常、清算和对账状态的运营控制台。业务能力与设计边界见 [V2 架构](docs/v2/ARCHITECTURE.md)和 [领域不变量](docs/v2/DOMAIN-INVARIANTS.md)。

## 工程方向

| 层 | 选择 |
|---|---|
| 后端 | Java 21、Spring Boot 4.0.9、Spring Modulith 2.0.8、Maven Wrapper 3.10.0 |
| 数据 | PostgreSQL、Spring Data JPA/Hibernate、Flyway |
| 安全与 API | Spring Security、Bean Validation、springdoc-openapi 3.0.3 |
| 前端 | React 19、TypeScript、Vite、shadcn/ui、Tailwind CSS、TanStack Query |
| 验证 | JUnit、Mockito、真实 PostgreSQL 集成测试、Spring Modulith、Playwright、GitHub Actions |

## 账务模型

金额以分表示：Java long 和 PostgreSQL BIGINT；JSON API 使用规范 NZD 十进制字符串；禁止浮点金额运算。客户存款账户是银行的负债，正常余额在贷方。开户模拟赠金来自显式 Simulation Reserve 资产账户。客户转账借记付款人存款负债、贷记收款人存款负债。JournalEntry 中 Posting 借贷必须平衡；成功后不修改或删除，错误通过新冲正凭证更正。账本是事实来源，展示余额是可重建投影。

## 文档

- 需求：[PRD](backend/docs/requirements/PRD.md)
- 领域：[DOMAIN-MODEL](backend/docs/domain/DOMAIN-MODEL.md)、[LEDGER-INVARIANTS](backend/docs/domain/LEDGER-INVARIANTS.md)
- 架构：[ARCHITECTURE](backend/docs/architecture/ARCHITECTURE.md)、[ADR 0001](backend/docs/architecture/adr/0001-modular-monolith-financial-ledger.md)
- 数据：[SCHEMA](backend/docs/database/SCHEMA.md)、[API 合同](backend/docs/api/API-CONTRACT.md)
- 工程：[TEST-STRATEGY](backend/docs/testing/TEST-STRATEGY.md)、[IMPLEMENTATION-STATUS](backend/docs/engineering/IMPLEMENTATION-STATUS.md)
- 来源地图：[SOURCE-MAP](backend/docs/engineering/SOURCE-MAP.md)
- 上游：[Bank of Anthos 审计](backend/docs/upstream/BANK-OF-ANTHOS-REVIEW.md)、[EchoCase 参考审查](backend/docs/upstream/ECHOCASE-REFERENCE-REVIEW.md)

## V2 工程证据

- [Round 1–4 状态及验收矩阵](docs/v2/STATUS.md)和 [Round 4 交付记录](docs/v2/ROUND-4-HANDOFF.md)
- [E3 性能数据、查询计划与条件](evidence/e3/)和 [P5 历史性能实验](backend/docs/performance/P5-PERFORMANCE-EXPERIMENT.md)
- [Round 2](evidence/round2/)、[Round 3](evidence/round3/)和 [Round 4](evidence/round4/) 原始工程证据

### 本地运行与验证

需要 Java 21 和 PostgreSQL。先创建本地角色与数据库，再设置连接环境变量；Flyway 在启动时执行待应用迁移。产品冻结版的银行端迁移为 V1–V15，清算模拟器为 V1–V5。

```powershell
psql -U postgres -c "CREATE ROLE ledgercore LOGIN PASSWORD 'choose-a-local-password';"
psql -U postgres -c "CREATE DATABASE ledgercore OWNER ledgercore;"
$env:LEDGERCORE_DB_URL = 'jdbc:postgresql://localhost:5432/ledgercore'
$env:LEDGERCORE_DB_USERNAME = 'ledgercore'
$env:LEDGERCORE_DB_PASSWORD = 'choose-a-local-password'
$env:LEDGERCORE_COOKIE_SECURE = 'false' # 仅供本地 HTTP 开发；默认值 true 适用于 HTTPS 部署
.\backend\mvnw.cmd -f .\backend\pom.xml spring-boot:run
```

健康检查：`GET /actuator/health`。OpenAPI 文档：`GET /v3/api-docs`。

运行测试需要一个独立的 PostgreSQL 测试数据库；测试不会清理或重建数据库：

```powershell
psql -U postgres -c "CREATE ROLE ledgercore_test LOGIN PASSWORD 'choose-a-test-password';"
psql -U postgres -c "CREATE DATABASE ledgercore_test OWNER ledgercore_test;"
$env:LEDGERCORE_TEST_DB_URL = 'jdbc:postgresql://localhost:5432/ledgercore_test'
$env:LEDGERCORE_TEST_DB_USERNAME = 'ledgercore_test'
$env:LEDGERCORE_TEST_DB_PASSWORD = 'choose-a-test-password'
.\backend\mvnw.cmd -f .\backend\pom.xml clean verify
```

测试数据库需由开发者单独创建并授权给测试角色。不要把真实凭据提交到仓库。

启动界面前，先按上述步骤运行后端，再于另一终端执行：

```powershell
cd .\frontend
pnpm install --frozen-lockfile
pnpm dev
```

Vite 将 `/api` 代理到本机 Spring Boot 服务。浏览器验收需要已安装 Chromium，并且后端与隔离测试数据库可用：

```powershell
pnpm lint
pnpm exec playwright install chromium
pnpm test
pnpm build
pnpm test:e2e
```

Playwright 会检查注册、开户、CSRF、转账失败、提交后响应丢失与原键恢复、历史分页、账本对账、跨客户 404、登出/登录及窄屏布局。

生产构建与同源代理配置见 [前端运行说明](frontend/README.md)。

## Bank of Anthos 来源

LedgerCore 受 [Google Cloud Bank of Anthos](https://github.com/GoogleCloudPlatform/bank-of-anthos) 启发，但独立实现，未从上游复制代码；项目与 Google 无关联或背书。只在未来实际复用代码时按 Apache License 2.0 保留来源和通知。审计细节与固定上游提交见 [Bank of Anthos 审计](backend/docs/upstream/BANK-OF-ANTHOS-REVIEW.md)。
