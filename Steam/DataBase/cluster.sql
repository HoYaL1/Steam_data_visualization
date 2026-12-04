-- 聚类分析结果表
--1.游戏市场聚类分析
CREATE TABLE IF NOT EXISTS game_market_cluster_analysis (
 cluster_id INT PRIMARY KEY COMMENT '聚类编号 (0,1,2,3)',
 cluster_name VARCHAR(255) COMMENT '聚类名称',
 avg_price FLOAT COMMENT '平均价格 (美元)',
 avg_recommendations FLOAT COMMENT '平均推荐数',
 avg_release_year FLOAT COMMENT '平均发行年份',
free_ratio FLOAT COMMENT '免费游戏比例 (0~1)'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO game_market_cluster_analysis (cluster_id, cluster_name, avg_price, avg_recommendations, avg_release_year, free_ratio)
VALUES
    (0, '平价独立游戏', 8.54, 361.76, 2022.10, 0.00),
    (1, '新锐潜力游戏', 9.02, 272.95, 2024.55, 0.00),
    (2, '完全免费游戏', 0.00, 29.33, 2023.59, 1.00),
    (3, '3A级现象级大作', 30.37, 274022.08, 2023.25, 0.12);

--2.游戏类型聚类分析
CREATE TABLE game_genre_cluster_analysis (
cluster_id INT PRIMARY KEY COMMENT '簇号（主键）',
cluster_name VARCHAR(100) NOT NULL COMMENT '簇的含义/类别名称',
top1_genre VARCHAR(50) NOT NULL COMMENT 'TOP1类型',
top1_ratio DECIMAL(5,2) NOT NULL COMMENT 'TOP1占比(%)',
top2_genre VARCHAR(50) NOT NULL COMMENT 'TOP2类型',
top2_ratio DECIMAL(5,2) NOT NULL COMMENT 'TOP2占比(%)',
top3_genre VARCHAR(50) NOT NULL COMMENT 'TOP3类型',
top3_ratio DECIMAL(5,2) NOT NULL COMMENT 'TOP3占比(%)',
other_ratio DECIMAL(5,2) NOT NULL COMMENT '其他类型占比(%)',
representative_game VARCHAR(200) NOT NULL COMMENT '代表作名称',
img_path VARCHAR(255) NOT NULL COMMENT '代表作图片路径'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT '游戏类型聚类结果表（含真实代表作）';

INSERT INTO game_genre_cluster_analysis VALUES
(0, '冒险RPG独立游戏', 'Adventure', 33.28, 'Indie', 29.97, 'RPG', 14.70, 22.05, 'Stray（迷失）', '/Views/img/genreCluster/stray.jpg'),
(1, '动作冒险爆款游戏', 'Action', 35.77, 'Indie', 24.63, 'Adventure', 16.61, 22.99, 'Black Myth: Wukong（黑神话：悟空）', '/Views/img/genreCluster/black.jpg'),
(2, '独立休闲小游戏', 'Casual', 38.95, 'Indie', 38.95, 'Strategy', 10.07, 12.03, 'Balatro（巴拉特罗）', '/Views/img/genreCluster/joker.jpg'),
(3, '策略RPG独立游戏', 'Indie', 36.49, 'Strategy', 18.59, 'RPG', 14.58, 30.34, 'Starfield（星空）', '/Views/img/genreCluster/star.jpg'),
(4, '模拟经营类游戏', 'Simulation', 39.95, 'Casual', 13.40, 'Strategy', 11.35, 35.30, 'FIFA 22', '/Views/img/genreCluster/fifa.jpg'),
(5, '休闲冒险小游戏', 'Casual', 39.74, 'Adventure', 29.17, 'Indie', 13.87, 17.22, 'The Stanley Parable（史丹利的寓言）', '/Views/img/genreCluster/stan.jpg'),
(6, '综合模拟冒险类游戏', 'Simulation', 19.58, 'Adventure', 19.46, 'Indie', 17.88, 43.08, 'Sons Of The Forest（森林之子）', '/Views/img/genreCluster/forest.jpg'),
(7, '动作休闲混合类游戏', 'Action', 25.24, 'Casual', 25.24, 'Indie', 20.82, 28.70, 'Battlefield™ 2042（战地2042）', '/Views/img/genreCluster/battle.jpg'),
(8, '休闲模拟综合类游戏', 'Casual', 25.52, 'Indie', 25.52, 'Simulation', 25.52, 23.44, 'Cookie Clicker（饼干点点乐）', '/Views/img/genreCluster/cookie.jpeg');