# LedgerCore

LedgerCore 是 NZD 单币种模拟银行教学应用。个人账户、组织付款和批量薪资通过复式账本、PostgreSQL 事务与清算模拟器连接到 React 控制台。适合从记账不变量、锁顺序和幂等恢复开始阅读。

## 学习入口

- [V2 教材 PDF](manual/dist/LedgerCore-V2-Enterprise-Banking-Reliability-Engineering.pdf)，180 页。[V1 历史教材 PDF](https://github.com/miku-wwl/ledgercore/blob/6cce3863586f297ee5db18729168565db966427b/manual/dist/LedgerCore-Enterprise-Java-Fullstack-Engineering.pdf)，46 页。
- [V2 架构](docs/v2/ARCHITECTURE.md)与[领域不变量](docs/v2/DOMAIN-INVARIANTS.md)。
- [历史工程与研究归档](docs/HISTORICAL_ARCHIVE.md)。产品冻结提交 `26f58a17c6e4503a8b64f0612c1e7e1e819ce6c1`。教材与 E12 研究固定提交 `2c25ef459f2e49bcc1a8b237a1a652d7c205fbcd`。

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

## 源码结构

| 目录 | 学习内容 |
|---|---|
| [`backend/`](backend/) | Spring Boot、账本、数据库迁移与真实 PostgreSQL 集成测试 |
| [`clearing-simulator/`](clearing-simulator/) | 模拟清算、持久状态和数据库测试 |
| [`frontend/`](frontend/) | React UI、OpenAPI 客户端与 Playwright 工作流 |

## 本地运行与验证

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

## 边界与许可

应用只处理模拟交易。历史 E12 结果适用于其冻结源码，完整 CSV、查询计划、故障与恢复限制见[历史工程与研究归档](docs/HISTORICAL_ARCHIVE.md)。源码以 [Apache 2.0](LICENSE) 发布。 [上游来源审查](https://github.com/miku-wwl/ledgercore/blob/6cce3863586f297ee5db18729168565db966427b/backend/docs/upstream/BANK-OF-ANTHOS-REVIEW.md)
