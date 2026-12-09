-- DDL 035: the reader's own holdings on the Portfolio page, one row per lot.
-- Owner's decision of 2026-12-09 ("add the holdings table"). Idempotent. No DROP, no change to an existing table.
-- A lot holds the shares as the reader's broker shows them on `sharesOn` (a New York date); splits of the standard
-- prices after that day are applied when the lot is read. A removed lot keeps its row (`removedAt`).

CREATE TABLE IF NOT EXISTS `portfolio_holdings` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `userId` bigint unsigned NOT NULL,
  `cik` int NOT NULL,
  `ticker` varchar(20) NOT NULL,
  `account` varchar(64) NOT NULL DEFAULT '',
  `shares` decimal(20,6) NOT NULL,
  `sharesOn` date NOT NULL,
  `costTotal` decimal(20,2) NULL,
  `acquiredOn` date NULL,
  `note` varchar(255) NULL,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `removedAt` timestamp NULL,
  PRIMARY KEY (`id`),
  KEY `idx_portfolio_holdings_user` (`userId`, `removedAt`),
  CONSTRAINT `fk_portfolio_holdings_user` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE CASCADE
);
