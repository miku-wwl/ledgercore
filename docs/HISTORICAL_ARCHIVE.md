# 历史工程归档

精简前的 852 个跟踪文件已在 GitHub 按原始 Blob 逐一恢复并校验。

- [带注释标签 `archive/pre-learning-slim-2026-12-05`](https://github.com/miku-wwl/ledgercore/tree/archive/pre-learning-slim-2026-12-05)
- [固定源码 `6cce3863586f297ee5db18729168565db966427b`](https://github.com/miku-wwl/ledgercore/tree/6cce3863586f297ee5db18729168565db966427b)
- [归档 Release 与逐文件 SHA-256 清单](https://github.com/miku-wwl/ledgercore/releases/tag/archive/pre-learning-slim-2026-12-05)

## 现行教材与学习入口

- [V2 180 页教材](../manual/dist/LedgerCore-V2-Enterprise-Banking-Reliability-Engineering.pdf)与[当前运行入口](../README.md)。
- [V1 历史教材 PDF](https://github.com/miku-wwl/ledgercore/blob/6cce3863586f297ee5db18729168565db966427b/manual/dist/LedgerCore-Enterprise-Java-Fullstack-Engineering.pdf)。

## 历史材料

- [历史实验与原始数据](https://github.com/miku-wwl/ledgercore/tree/6cce3863586f297ee5db18729168565db966427b/evidence) 与[实验运行器](https://github.com/miku-wwl/ledgercore/tree/6cce3863586f297ee5db18729168565db966427b/assessment)。
- [教材完整源稿、图稿和出版工具](https://github.com/miku-wwl/ledgercore/tree/6cce3863586f297ee5db18729168565db966427b/manual)。
- [E12 Source Freeze](v2/E12-SOURCE-FREEZE.md) 记录研究冻结、条件、验收结论和限制。

在现有仓库中建立单独的历史检出后，可以按原版文档读取源码及实验材料。需要核对原始 Git 字节时，可用文件清单中的 Blob ID 执行 `git cat-file blob <id>`。

```sh
git fetch origin tag archive/pre-learning-slim-2026-12-05
git worktree add --detach ../ledgercore-history 6cce3863586f297ee5db18729168565db966427b
```

本轮状态为 `HISTORICAL_EVIDENCE_PRESERVED` 和 `HISTORICAL_EXPERIMENTS_NOT_RERUN`。已归档的历史安全发现以原报告为准。
