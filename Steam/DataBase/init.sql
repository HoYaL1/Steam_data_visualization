-- ============================================================
-- Steam 数据可视化平台 - 数据库初始化脚本
-- 数据库: MySQL 8.0+
-- 字符集: utf8mb4
-- 说明: 根据"前端可展示的数据"7大类可视化需求设计
-- ============================================================

CREATE DATABASE IF NOT EXISTS steam DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
create user 'steamer' identified by '123456'; --创建用户
grant all on steam.* to steamer; --对用户授权
USE steam;
-- ============================================================
 -- 用户表
create table if not exists user(
    id int auto_increment primary key comment '用户id，自增',
    name varchar(20) not null comment '用户名',
    password char(32) not null comment '密码的md5',
    nickname        VARCHAR(50) DEFAULT '' COMMENT '昵称',
    avatar          VARCHAR(500) DEFAULT '/static/img/avatar/default.jpeg' COMMENT '头像URL',
    role            ENUM('player','developer','admin') NOT NULL DEFAULT 'player' COMMENT '用户角色: player=游戏玩家, developer=游戏开发者, admin=超级管理员',
    create_time datetime default current_timestamp comment '用户注册时间',
    update_time datetime default current_timestamp on update current_timestamp comment '最后修改时间',
    unique key idx_user_name(name)
    )default charset =utf8mb4 comment '用户信息';
-- ============================================================

-- ============================================================
-- 【基础表】游戏主表
-- 支撑可视化: 1.1~1.4 宏观趋势 / 3.1~3.5 价格分析 / 4.1~4.4 热度分析 / 7.1~7.3 Early Access
-- ============================================================
DROP TABLE IF EXISTS steam_games;
CREATE TABLE steam_games (
    id              BIGINT AUTO_INCREMENT PRIMARY KEY COMMENT '自增主键',
    appid           INT NOT NULL COMMENT 'Steam 应用唯一标识',
    name            VARCHAR(500) NOT NULL DEFAULT '' COMMENT '游戏名称',
    release_year    INT COMMENT '发布年份',
    release_date    VARCHAR(100) DEFAULT '' COMMENT '发布日期原始值',
    release_month   INT COMMENT '发布月份（从release_date解析，用于1.2月度热力图）',
    price           DECIMAL(10,2) NOT NULL DEFAULT 0.00 COMMENT '价格（美元），0.00=免费',
    recommendations INT NOT NULL DEFAULT 0 COMMENT '玩家推荐数',
    is_free         TINYINT(1) NOT NULL DEFAULT 0 COMMENT '是否免费: 0=付费 1=免费，支撑1.3/3.5免费占比分析',
    is_early_access TINYINT(1) NOT NULL DEFAULT 0 COMMENT '是否抢先体验: 0=否 1=是，支撑7.1/7.2 EA分析',
    created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_appid (appid),
    INDEX idx_release_year (release_year),
    INDEX idx_release_month (release_month),
    INDEX idx_price (price),
    INDEX idx_recommendations (recommendations),
    INDEX idx_is_free (is_free),
    INDEX idx_is_early_access (is_early_access)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='游戏主表';


-- ============================================================
-- 【基础表】游戏类型字典表
-- 支撑可视化: 2.1~2.6 类型分析全部图表
-- ============================================================
DROP TABLE IF EXISTS steam_genres;
CREATE TABLE steam_genres (
    id   INT AUTO_INCREMENT PRIMARY KEY COMMENT '自增主键',
    name VARCHAR(100) NOT NULL COMMENT '类型名称: Action/RPG/Indie/Casual等',
    UNIQUE KEY uk_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='游戏类型字典表';


-- ============================================================
-- 【基础表】游戏-类型关联表
-- 支撑可视化: 2.1类型分布 / 2.2类型年度趋势 / 2.3类型推荐 / 2.4类型价格 / 2.5 Indie占比 / 2.6类型组合
-- ============================================================
DROP TABLE IF EXISTS steam_game_genres;
CREATE TABLE steam_game_genres (
    id       BIGINT AUTO_INCREMENT PRIMARY KEY COMMENT '自增主键',
    game_id  BIGINT NOT NULL COMMENT '游戏主表ID',
    genre_id INT NOT NULL COMMENT '类型ID',
    UNIQUE KEY uk_game_genre (game_id, genre_id),
    INDEX idx_genre_id (genre_id),
    CONSTRAINT fk_gg_game FOREIGN KEY (game_id) REFERENCES steam_games(id) ON DELETE CASCADE,
    CONSTRAINT fk_gg_genre FOREIGN KEY (genre_id) REFERENCES steam_genres(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='游戏-类型关联表';




-- ============================================================
-- 【聚合表1】年度统计汇总表
-- 支撑可视化: 1.1游戏发布年度趋势 / 1.4各年度新增对比 / 1.3免费vs付费年度占比 / 3.4年度平均价格 / 3.5免费游戏比例年度变化
-- ============================================================
DROP TABLE IF EXISTS steam_annual_stats;
CREATE TABLE steam_annual_stats (
    id                    INT AUTO_INCREMENT PRIMARY KEY COMMENT '自增主键',
    stat_year             INT NOT NULL COMMENT '统计年份',
    total_games           INT NOT NULL DEFAULT 0 COMMENT '当年发布游戏总数 → 1.1/1.4',
    free_games            INT NOT NULL DEFAULT 0 COMMENT '免费游戏数 → 1.3',
    paid_games            INT NOT NULL DEFAULT 0 COMMENT '付费游戏数 → 1.3',
    free_ratio            DECIMAL(5,2) DEFAULT NULL COMMENT '免费游戏占比(%) → 3.5',
    avg_price             DECIMAL(10,2) DEFAULT NULL COMMENT '平均价格(仅付费) → 3.4',
    median_price          DECIMAL(10,2) DEFAULT NULL COMMENT '中位价格(仅付费)',
    total_recommendations BIGINT NOT NULL DEFAULT 0 COMMENT '总推荐数',
    avg_recommendations   DECIMAL(15,2) DEFAULT NULL COMMENT '平均推荐数',
    early_access_count    INT NOT NULL DEFAULT 0 COMMENT '抢先体验游戏数 → 7.2',
    early_access_ratio    DECIMAL(5,2) DEFAULT NULL COMMENT '抢先体验占比(%) → 7.2',
    created_at            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_stat_year (stat_year)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='年度统计汇总表 → 支撑1.1/1.3/1.4/3.4/3.5/7.2';


-- ============================================================
-- 【聚合表2】月度发布统计表
-- 支撑可视化: 1.2 月度发布数量热力图
-- 注意: 当前代码未引用，可视化大屏开发时需启用
-- ============================================================
-- DROP TABLE IF EXISTS steam_monthly_stats;
-- CREATE TABLE steam_monthly_stats (
--     id            BIGINT AUTO_INCREMENT PRIMARY KEY COMMENT '自增主键',
--     stat_year     INT NOT NULL COMMENT '统计年份',
--     stat_month    INT NOT NULL COMMENT '统计月份(1-12)',
--     game_count    INT NOT NULL DEFAULT 0 COMMENT '该月发布游戏数 → 1.2',
--     created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
--     UNIQUE KEY uk_year_month (stat_year, stat_month)
-- ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='月度发布统计表 → 支撑1.2月度热力图';


-- ============================================================
-- 【聚合表3】类型年度统计表
-- 支撑可视化: 2.2各类型年度发布趋势 / 2.3各类型平均推荐数 / 2.4各类型平均价格 / 2.5 Indie占比年度变化
-- 注意: 当前代码未引用，可视化大屏开发时需启用
-- ============================================================
-- DROP TABLE IF EXISTS steam_genre_annual_stats;
-- CREATE TABLE steam_genre_annual_stats (
--     id                   BIGINT AUTO_INCREMENT PRIMARY KEY COMMENT '自增主键',
--     genre_id             INT NOT NULL COMMENT '类型ID',
--     genre_name           VARCHAR(100) NOT NULL DEFAULT '' COMMENT '类型名称(冗余加速查询)',
--     stat_year            INT NOT NULL COMMENT '统计年份',
--     game_count           INT NOT NULL DEFAULT 0 COMMENT '该类型当年游戏数 → 2.2',
--     game_count_ratio     DECIMAL(5,2) DEFAULT NULL COMMENT '该类型当年占比(%) → 2.2/2.5',
--     avg_price            DECIMAL(10,2) DEFAULT NULL COMMENT '该类型当年平均价格(付费) → 2.4',
--     avg_recommendations  DECIMAL(15,2) DEFAULT NULL COMMENT '该类型当年平均推荐数 → 2.3',
--     total_recommendations BIGINT NOT NULL DEFAULT 0 COMMENT '该类型当年总推荐数',
--     created_at           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
--     updated_at           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
--     UNIQUE KEY uk_genre_year (genre_id, stat_year),
--     INDEX idx_stat_year (stat_year),
--     CONSTRAINT fk_gas_genre FOREIGN KEY (genre_id) REFERENCES steam_genres(id) ON DELETE CASCADE
-- ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='类型年度统计表 → 支撑2.2/2.3/2.4/2.5';


-- ============================================================
-- 【聚合表4】类型总体统计表
-- 支撑可视化: 2.1游戏类型总体分布(饼图)
-- 注意: 当前代码未引用，可视化大屏开发时需启用
-- ============================================================
-- DROP TABLE IF EXISTS steam_genre_stats;
-- CREATE TABLE steam_genre_stats (
--     id                   INT AUTO_INCREMENT PRIMARY KEY COMMENT '自增主键',
--     genre_id             INT NOT NULL COMMENT '类型ID',
--     genre_name           VARCHAR(100) NOT NULL DEFAULT '' COMMENT '类型名称(冗余)',
--     game_count           INT NOT NULL DEFAULT 0 COMMENT '该类型游戏总数 → 2.1',
--     game_count_ratio     DECIMAL(5,2) DEFAULT NULL COMMENT '占比(%) → 2.1',
--     avg_price            DECIMAL(10,2) DEFAULT NULL COMMENT '该类型平均价格 → 2.4',
--     avg_recommendations  DECIMAL(15,2) DEFAULT NULL COMMENT '该类型平均推荐数 → 2.3',
--     total_recommendations BIGINT NOT NULL DEFAULT 0 COMMENT '总推荐数',
--     created_at           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
--     updated_at           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
--     UNIQUE KEY uk_genre_id (genre_id),
--     CONSTRAINT fk_gs_genre FOREIGN KEY (genre_id) REFERENCES steam_genres(id) ON DELETE CASCADE
-- ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='类型总体统计表 → 支撑2.1/2.3/2.4';


-- ============================================================
-- 【聚合表5】类型组合统计表
-- 支撑可视化: 2.6 类型组合关联分析(桑基图/和弦图)
-- 注意: 当前代码未引用，可视化大屏开发时需启用
-- ============================================================
-- DROP TABLE IF EXISTS steam_genre_combination;
-- CREATE TABLE steam_genre_combination (
--     id              BIGINT AUTO_INCREMENT PRIMARY KEY COMMENT '自增主键',
--     genre_id_1      INT NOT NULL COMMENT '类型1 ID',
--     genre_id_2      INT NOT NULL COMMENT '类型2 ID',
--     genre_name_1    VARCHAR(100) NOT NULL DEFAULT '' COMMENT '类型1名称(冗余)',
--     genre_name_2    VARCHAR(100) NOT NULL DEFAULT '' COMMENT '类型2名称(冗余)',
--     combination_count INT NOT NULL DEFAULT 0 COMMENT '两类型同时出现的游戏数 → 2.6',
--     created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
--     UNIQUE KEY uk_genre_pair (genre_id_1, genre_id_2),
--     INDEX idx_genre_id_2 (genre_id_2)
-- ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='类型组合统计表 → 支撑2.6类型关联桑基图';


-- ============================================================
-- 【聚合表6】价格区间统计表
-- 支撑可视化: 3.1价格分布直方图 / 3.2价格区间游戏数量(环形图)
-- 注意: 当前代码未引用，可视化大屏开发时需启用
-- ============================================================
-- DROP TABLE IF EXISTS steam_price_range_stats;
-- CREATE TABLE steam_price_range_stats (
--     id              INT AUTO_INCREMENT PRIMARY KEY COMMENT '自增主键',
--     price_range     VARCHAR(50) NOT NULL COMMENT '价格区间标签: Free/$0~$5/$5~$10/$10~$20/$20~$50/$50+',
--     range_min       DECIMAL(10,2) DEFAULT NULL COMMENT '区间下限(含)',
--     range_max       DECIMAL(10,2) DEFAULT NULL COMMENT '区间上限(不含)',
--     game_count      INT NOT NULL DEFAULT 0 COMMENT '该区间游戏数 → 3.1/3.2',
--     percentage      DECIMAL(5,2) DEFAULT NULL COMMENT '占比(%) → 3.2',
--     stat_year       INT DEFAULT NULL COMMENT '统计年份, NULL=全部年份',
--     created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
--     UNIQUE KEY uk_range_year (price_range, stat_year)
-- ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='价格区间统计表 → 支撑3.1/3.2';


-- ============================================================
-- 【聚合表7】热门游戏排行表
-- 支撑可视化: 4.1 Top20热门游戏 / 4.2零推荐占比 / 4.3推荐数分布 / 4.4热门游戏价格特征
-- 注意: 当前代码未引用，可视化大屏开发时需启用
-- ============================================================
-- DROP TABLE IF EXISTS steam_top_games;
-- CREATE TABLE steam_top_games (
--     id              INT AUTO_INCREMENT PRIMARY KEY COMMENT '自增主键',
--     appid           INT NOT NULL COMMENT 'Steam应用ID',
--     name            VARCHAR(500) NOT NULL DEFAULT '' COMMENT '游戏名称',
--     price           DECIMAL(10,2) NOT NULL DEFAULT 0.00 COMMENT '价格',
--     recommendations INT NOT NULL DEFAULT 0 COMMENT '推荐数',
--     release_year    INT COMMENT '发布年份',
--     rank_type       VARCHAR(50) NOT NULL DEFAULT 'all' COMMENT '排行类型: all=总榜/year_2021=年度榜等',
--     stat_year       INT DEFAULT NULL COMMENT '统计年份, NULL=全部',
--     created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
--     INDEX idx_rank_type (rank_type),
--     INDEX idx_recommendations (recommendations)
-- ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='热门游戏排行表 → 支撑4.1/4.4';


-- ============================================================
-- 【聚合表8】推荐数分布统计表
-- 支撑可视化: 4.2零推荐游戏占比 / 4.3推荐数分布(对数直方图)
-- 注意: 当前代码未引用，可视化大屏开发时需启用
-- ============================================================
-- DROP TABLE IF EXISTS steam_recommendation_stats;
-- CREATE TABLE steam_recommendation_stats (
--     id                  INT AUTO_INCREMENT PRIMARY KEY COMMENT '自增主键',
--     rec_range           VARCHAR(50) NOT NULL COMMENT '推荐数区间: 0/1~10/11~100/101~1000/1001~10000/10000+',
--     range_min           INT DEFAULT NULL COMMENT '区间下限(含)',
--     range_max           INT DEFAULT NULL COMMENT '区间上限(不含)',
--     game_count          INT NOT NULL DEFAULT 0 COMMENT '该区间游戏数 → 4.3',
--     percentage          DECIMAL(5,2) DEFAULT NULL COMMENT '占比(%) → 4.2',
--     zero_rec_count      INT NOT NULL DEFAULT 0 COMMENT '零推荐游戏数(仅rec_range=0时有效) → 4.2',
--     zero_rec_ratio      DECIMAL(5,2) DEFAULT NULL COMMENT '零推荐占比(%) → 4.2',
--     stat_year           INT DEFAULT NULL COMMENT '统计年份, NULL=全部',
--     created_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
--     UNIQUE KEY uk_range_year (rec_range, stat_year)
-- ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='推荐数分布统计表 → 支撑4.2/4.3';


-- ============================================================
-- 【聚合表9】开发商/发行商统计表
-- 支撑可视化: 5.1最多产开发商Top15 / 5.2最多产发行商Top15 / 5.3自研自发vs第三方 / 5.4头部发行商年度发布量
-- 注意: 当前代码未引用，可视化大屏开发时需启用
-- ============================================================
-- DROP TABLE IF EXISTS steam_dev_pub_stats;
-- CREATE TABLE steam_dev_pub_stats (
--     id                   BIGINT AUTO_INCREMENT PRIMARY KEY COMMENT '自增主键',
--     entity_type          ENUM('developer','publisher') NOT NULL COMMENT '实体类型 → 5.1/5.2',
--     entity_id            INT NOT NULL COMMENT '开发商/发行商ID',
--     entity_name          VARCHAR(500) NOT NULL DEFAULT '' COMMENT '名称(冗余加速查询)',
--     total_games          INT NOT NULL DEFAULT 0 COMMENT '关联游戏总数 → 5.1/5.2',
--     total_recommendations BIGINT NOT NULL DEFAULT 0 COMMENT '关联游戏总推荐数',
--     avg_price            DECIMAL(10,2) DEFAULT NULL COMMENT '关联游戏平均价格',
--     is_self_published    TINYINT(1) DEFAULT NULL COMMENT '是否自研自发(仅developer) → 5.3',
--     self_published_count INT NOT NULL DEFAULT 0 COMMENT '自研自发游戏数 → 5.3',
--     third_party_count    INT NOT NULL DEFAULT 0 COMMENT '第三方发行游戏数 → 5.3',
--     stat_year            INT DEFAULT NULL COMMENT '统计年份, NULL=全部 → 5.4',
--     created_at           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
--     UNIQUE KEY uk_entity_year (entity_type, entity_id, stat_year),
--     INDEX idx_entity_type (entity_type),
--     INDEX idx_total_games (total_games)
-- ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='开发商/发行商统计表 → 支撑5.1/5.2/5.3/5.4';


-- ============================================================
-- 【聚合表10】分类标签统计表
-- 支撑可视化: 6.1分类标签词云 / 6.2单人vs多人 / 6.3 Steam特性支持率(雷达图)
-- 注意: 当前代码未引用，可视化大屏开发时需启用
-- ============================================================
-- DROP TABLE IF EXISTS steam_category_stats;
-- CREATE TABLE steam_category_stats (
--     id              INT AUTO_INCREMENT PRIMARY KEY COMMENT '自增主键',
--     category_id     INT NOT NULL COMMENT '分类ID',
--     category_name   VARCHAR(200) NOT NULL DEFAULT '' COMMENT '分类名称(冗余)',
--     game_count      INT NOT NULL DEFAULT 0 COMMENT '该分类游戏数 → 6.1词云',
--     percentage      DECIMAL(5,2) DEFAULT NULL COMMENT '占比(%) → 6.3雷达图',
--     stat_year       INT DEFAULT NULL COMMENT '统计年份, NULL=全部 → 6.4',
--     created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
--     UNIQUE KEY uk_category_year (category_id, stat_year),
--     CONSTRAINT fk_cs_category FOREIGN KEY (category_id) REFERENCES steam_categories(id) ON DELETE CASCADE
-- ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='分类标签统计表 → 支撑6.1/6.2/6.3';


-- ============================================================
-- 【聚合表11】VR游戏年度统计表
-- 支撑可视化: 6.4 VR游戏占比及趋势
-- 注意: 当前代码未引用，可视化大屏开发时需启用
-- ============================================================
-- DROP TABLE IF EXISTS steam_vr_stats;
-- CREATE TABLE steam_vr_stats (
--     id              INT AUTO_INCREMENT PRIMARY KEY COMMENT '自增主键',
--     stat_year       INT NOT NULL COMMENT '统计年份',
--     vr_game_count   INT NOT NULL DEFAULT 0 COMMENT 'VR游戏数 → 6.4',
--     total_game_count INT NOT NULL DEFAULT 0 COMMENT '当年游戏总数',
--     vr_ratio        DECIMAL(5,2) DEFAULT NULL COMMENT 'VR占比(%) → 6.4',
--     created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
--     UNIQUE KEY uk_stat_year (stat_year)
-- ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='VR游戏年度统计表 → 支撑6.4';


-- ============================================================
-- 【聚合表12】单人vs多人统计表
-- 支撑可视化: 6.2 单人vs多人游戏占比(环形图)
-- 注意: 当前代码未引用，可视化大屏开发时需启用
-- ============================================================
-- DROP TABLE IF EXISTS steam_multiplayer_stats;
-- CREATE TABLE steam_multiplayer_stats (
--     id                  INT AUTO_INCREMENT PRIMARY KEY COMMENT '自增主键',
--     stat_year           INT DEFAULT NULL COMMENT '统计年份, NULL=全部',
--     single_player_count INT NOT NULL DEFAULT 0 COMMENT '单人游戏数 → 6.2',
--     multi_player_count  INT NOT NULL DEFAULT 0 COMMENT '多人游戏数 → 6.2',
--     both_count          INT NOT NULL DEFAULT 0 COMMENT '同时支持单人和多人',
--     total_count         INT NOT NULL DEFAULT 0 COMMENT '游戏总数',
--     single_ratio        DECIMAL(5,2) DEFAULT NULL COMMENT '单人占比(%)',
--     multi_ratio         DECIMAL(5,2) DEFAULT NULL COMMENT '多人占比(%)',
--     created_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
--     UNIQUE KEY uk_stat_year (stat_year)
-- ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='单人vs多人统计表 → 支撑6.2';


-- ============================================================
-- 【聚合表13】Early Access统计表
-- 支撑可视化: 7.1 EA占比 / 7.2 EA年度趋势 / 7.3 EA vs正式版价格对比
-- 注意: 当前代码未引用，可视化大屏开发时需启用
-- ============================================================
-- DROP TABLE IF EXISTS steam_early_access_stats;
-- CREATE TABLE steam_early_access_stats (
--     id                    INT AUTO_INCREMENT PRIMARY KEY COMMENT '自增主键',
--     stat_year             INT NOT NULL COMMENT '统计年份',
--     ea_game_count         INT NOT NULL DEFAULT 0 COMMENT 'EA游戏数 → 7.1/7.2',
--     non_ea_game_count     INT NOT NULL DEFAULT 0 COMMENT '非EA游戏数',
--     ea_ratio              DECIMAL(5,2) DEFAULT NULL COMMENT 'EA占比(%) → 7.1/7.2',
--     ea_avg_price          DECIMAL(10,2) DEFAULT NULL COMMENT 'EA平均价格 → 7.3',
--     non_ea_avg_price      DECIMAL(10,2) DEFAULT NULL COMMENT '非EA平均价格 → 7.3',
--     ea_avg_recommendations DECIMAL(15,2) DEFAULT NULL COMMENT 'EA平均推荐数',
--     non_ea_avg_recommendations DECIMAL(15,2) DEFAULT NULL COMMENT '非EA平均推荐数',
--     created_at            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
--     UNIQUE KEY uk_stat_year (stat_year)
-- ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Early Access统计表 → 支撑7.1/7.2/7.3';


-- ============================================================
-- 用户收藏表
-- ============================================================
CREATE TABLE IF NOT EXISTS user_favorite (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id     INT NOT NULL COMMENT '用户ID',
    game_id     BIGINT NOT NULL COMMENT '游戏ID(steam_games.id)',
    created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '收藏时间',
    UNIQUE KEY uk_user_game (user_id, game_id),
    INDEX idx_user_id (user_id),
    CONSTRAINT fk_fav_user FOREIGN KEY (user_id) REFERENCES user(id) ON DELETE CASCADE,
    CONSTRAINT fk_fav_game FOREIGN KEY (game_id) REFERENCES steam_games(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='用户收藏表';

-- ============================================================
-- 游戏评论表
-- ============================================================
CREATE TABLE IF NOT EXISTS game_reviews (
    id            BIGINT AUTO_INCREMENT PRIMARY KEY COMMENT '评论ID',
    game_id       BIGINT NOT NULL COMMENT '游戏ID(steam_games.id)',
    user_id       INT NOT NULL COMMENT '用户ID',
    rating        TINYINT NOT NULL DEFAULT 0 COMMENT '评分(1-5星), 0表示未评分',
    comment_text  TEXT COMMENT '评论内容',
    created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    INDEX idx_game_id (game_id),
    INDEX idx_user_id (user_id),
    INDEX idx_created_at (created_at),
    UNIQUE KEY uk_user_game_review (user_id, game_id),
    CONSTRAINT fk_review_game FOREIGN KEY (game_id) REFERENCES steam_games(id) ON DELETE CASCADE,
    CONSTRAINT fk_review_user FOREIGN KEY (user_id) REFERENCES user(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='游戏评论表';
