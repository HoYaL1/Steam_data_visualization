#!/usr/bin/env python3
"""
Steam 游戏数据 CSV 导入脚本
从 DataSource/a_steam_data_2021_2025.csv 导入到 MySQL
自动判断 is_free (price == 0 即为免费)
同时填充 genres/categories/developers/publishers 关联表
"""

import csv
import sys
import time
import pymysql

# ===== 配置 =====
CSV_PATH = "a_steam_data_2021_2025.csv"
MYSQL_HOST = "192.168.79.101"
MYSQL_PORT = 3306
MYSQL_USER = "steamer"
MYSQL_PASS = "123456"
MYSQL_DB = "steam"

BATCH_SIZE = 500  # 批量插入大小


def get_conn():
    return pymysql.connect(
        host=MYSQL_HOST, port=MYSQL_PORT,
        user=MYSQL_USER, password=MYSQL_PASS,
        database=MYSQL_DB, charset="utf8mb4",
        autocommit=False
    )


def ensure_tables(cursor):
    """确保所有需要的关联表都已创建"""
    tables = {
        "steam_genres": """
            CREATE TABLE IF NOT EXISTS steam_genres (
                id   INT AUTO_INCREMENT PRIMARY KEY COMMENT '自增主键',
                name VARCHAR(100) NOT NULL COMMENT '类型名称',
                UNIQUE KEY uk_name (name)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='游戏类型字典表'
        """,
        "steam_game_genres": """
            CREATE TABLE IF NOT EXISTS steam_game_genres (
                id       BIGINT AUTO_INCREMENT PRIMARY KEY COMMENT '自增主键',
                game_id  BIGINT NOT NULL COMMENT '游戏主表ID',
                genre_id INT NOT NULL COMMENT '类型ID',
                UNIQUE KEY uk_game_genre (game_id, genre_id),
                INDEX idx_genre_id (genre_id)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='游戏-类型关联表'
        """,
        "steam_categories": """
            CREATE TABLE IF NOT EXISTS steam_categories (
                id   INT AUTO_INCREMENT PRIMARY KEY COMMENT '自增主键',
                name VARCHAR(200) NOT NULL COMMENT '分类名称',
                UNIQUE KEY uk_name (name)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='游戏分类字典表'
        """,
        "steam_game_categories": """
            CREATE TABLE IF NOT EXISTS steam_game_categories (
                id          BIGINT AUTO_INCREMENT PRIMARY KEY COMMENT '自增主键',
                game_id     BIGINT NOT NULL COMMENT '游戏主表ID',
                category_id INT NOT NULL COMMENT '分类ID',
                UNIQUE KEY uk_game_category (game_id, category_id),
                INDEX idx_category_id (category_id)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='游戏-分类关联表'
        """,
        "steam_developers": """
            CREATE TABLE IF NOT EXISTS steam_developers (
                id   INT AUTO_INCREMENT PRIMARY KEY COMMENT '自增主键',
                name VARCHAR(500) NOT NULL COMMENT '开发商名称',
                UNIQUE KEY uk_name (name(255))
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='开发商字典表'
        """,
        "steam_game_developers": """
            CREATE TABLE IF NOT EXISTS steam_game_developers (
                id           BIGINT AUTO_INCREMENT PRIMARY KEY COMMENT '自增主键',
                game_id      BIGINT NOT NULL COMMENT '游戏主表ID',
                developer_id INT NOT NULL COMMENT '开发商ID',
                UNIQUE KEY uk_game_developer (game_id, developer_id),
                INDEX idx_developer_id (developer_id)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='游戏-开发商关联表'
        """,
        "steam_publishers": """
            CREATE TABLE IF NOT EXISTS steam_publishers (
                id   INT AUTO_INCREMENT PRIMARY KEY COMMENT '自增主键',
                name VARCHAR(500) NOT NULL COMMENT '发行商名称',
                UNIQUE KEY uk_name (name(255))
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='发行商字典表'
        """,
        "steam_game_publishers": """
            CREATE TABLE IF NOT EXISTS steam_game_publishers (
                id           BIGINT AUTO_INCREMENT PRIMARY KEY COMMENT '自增主键',
                game_id      BIGINT NOT NULL COMMENT '游戏主表ID',
                publisher_id INT NOT NULL COMMENT '发行商ID',
                UNIQUE KEY uk_game_publisher (game_id, publisher_id),
                INDEX idx_publisher_id (publisher_id)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='游戏-发行商关联表'
        """,
    }

    for table_name, ddl in tables.items():
        cursor.execute(f"SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='steam' AND table_name='{table_name}'")
        if cursor.fetchone()[0] == 0:
            print(f"  创建表 {table_name} ...")
            cursor.execute(ddl)
        else:
            print(f"  表 {table_name} 已存在，跳过")


def ensure_steam_games_has_is_free(cursor):
    """确保 steam_games 表有 is_free 字段，没有则添加"""
    cursor.execute("SHOW COLUMNS FROM steam_games LIKE 'is_free'")
    if cursor.fetchone() is None:
        print("  添加 is_free 字段到 steam_games ...")
        cursor.execute("ALTER TABLE steam_games ADD COLUMN is_free TINYINT(1) NOT NULL DEFAULT 0 COMMENT '是否免费: 0=付费 1=免费' AFTER recommendations")
        cursor.execute("ALTER TABLE steam_games ADD INDEX idx_is_free (is_free)")
        print("  is_free 字段添加完成")
    else:
        print("  is_free 字段已存在，跳过")


def import_steam_games(cursor, rows):
    """批量插入 steam_games 表，is_free 由 price==0 自动判断"""
    sql = """INSERT INTO steam_games (appid, name, release_year, release_date, price, recommendations, is_free)
             VALUES (%s, %s, %s, %s, %s, %s, %s)
             ON DUPLICATE KEY UPDATE
                name=VALUES(name), release_year=VALUES(release_year),
                release_date=VALUES(release_date), price=VALUES(price),
                recommendations=VALUES(recommendations), is_free=VALUES(is_free)"""

    batch = []
    total = 0
    for row in rows:
        appid = int(row[0])
        name = row[1]
        release_year = int(row[2]) if row[2] else None
        release_date = row[3]
        # price: CSV 第6列(index 6)
        price = float(row[6]) if row[6] else 0.0
        recommendations = int(row[7]) if row[7] else 0
        is_free = 1 if price == 0 else 0

        batch.append((appid, name, release_year, release_date, price, recommendations, is_free))
        if len(batch) >= BATCH_SIZE:
            cursor.executemany(sql, batch)
            total += len(batch)
            batch = []
            print(f"    已插入 {total} 条游戏记录...")

    if batch:
        cursor.executemany(sql, batch)
        total += len(batch)

    print(f"  steam_games: 共插入/更新 {total} 条记录")
    return total


def get_or_create_ids(cursor, table, names):
    """获取或创建字典表记录，返回 {name: id} 映射"""
    if not names:
        return {}
    # 查询已有的
    placeholders = ','.join(['%s'] * len(names))
    cursor.execute(f"SELECT id, name FROM {table} WHERE name IN ({placeholders})", list(names))
    existing = {row[1]: row[0] for row in cursor.fetchall()}

    # 插入新的
    new_names = names - existing.keys()
    if new_names:
        sql = f"INSERT IGNORE INTO {table} (name) VALUES (%s)"
        cursor.executemany(sql, [(n,) for n in new_names])
        # 重新查询
        placeholders = ','.join(['%s'] * len(new_names))
        cursor.execute(f"SELECT id, name FROM {table} WHERE name IN ({placeholders})", list(new_names))
        for row in cursor.fetchall():
            existing[row[1]] = row[0]

    return existing


def import_genres(cursor, rows):
    """导入 steam_genres + steam_game_genres"""
    print("  处理类型(genres)数据...")

    # 收集所有类型名
    all_genres = set()
    game_genres = []  # [(game_id, genre_name), ...]

    # 先建 game_id 映射 (appid -> steam_games.id)
    cursor.execute("SELECT id, appid FROM steam_games")
    appid_to_id = {row[1]: row[0] for row in cursor.fetchall()}

    for row in rows:
        appid = int(row[0])
        genres_str = row[4]  # genres 列
        if not genres_str:
            continue
        game_id = appid_to_id.get(appid)
        if not game_id:
            continue
        for g in genres_str.split(';'):
            g = g.strip()
            if g:
                all_genres.add(g)
                game_genres.append((game_id, g))

    # 插入 steam_genres
    genre_map = get_or_create_ids(cursor, "steam_genres", all_genres)
    print(f"    类型总数: {len(genre_map)}")

    # 插入 steam_game_genres
    sql = """INSERT IGNORE INTO steam_game_genres (game_id, genre_id) VALUES (%s, %s)"""
    batch = []
    total = 0
    for game_id, genre_name in game_genres:
        genre_id = genre_map.get(genre_name)
        if genre_id:
            batch.append((game_id, genre_id))
            if len(batch) >= BATCH_SIZE:
                cursor.executemany(sql, batch)
                total += len(batch)
                batch = []
    if batch:
        cursor.executemany(sql, batch)
        total += len(batch)

    print(f"    steam_game_genres: 插入 {total} 条关联记录")


def import_categories(cursor, rows):
    """导入 steam_categories + steam_game_categories"""
    print("  处理分类(categories)数据...")

    all_categories = set()
    game_categories = []

    cursor.execute("SELECT id, appid FROM steam_games")
    appid_to_id = {row[1]: row[0] for row in cursor.fetchall()}

    for row in rows:
        appid = int(row[0])
        cats_str = row[5]  # categories 列
        if not cats_str:
            continue
        game_id = appid_to_id.get(appid)
        if not game_id:
            continue
        for c in cats_str.split(';'):
            c = c.strip()
            if c:
                all_categories.add(c)
                game_categories.append((game_id, c))

    cat_map = get_or_create_ids(cursor, "steam_categories", all_categories)
    print(f"    分类总数: {len(cat_map)}")

    sql = """INSERT IGNORE INTO steam_game_categories (game_id, category_id) VALUES (%s, %s)"""
    batch = []
    total = 0
    for game_id, cat_name in game_categories:
        cat_id = cat_map.get(cat_name)
        if cat_id:
            batch.append((game_id, cat_id))
            if len(batch) >= BATCH_SIZE:
                cursor.executemany(sql, batch)
                total += len(batch)
                batch = []
    if batch:
        cursor.executemany(sql, batch)
        total += len(batch)

    print(f"    steam_game_categories: 插入 {total} 条关联记录")


def import_developers(cursor, rows):
    """导入 steam_developers + steam_game_developers"""
    print("  处理开发商(developers)数据...")

    all_devs = set()
    game_devs = []

    cursor.execute("SELECT id, appid FROM steam_games")
    appid_to_id = {row[1]: row[0] for row in cursor.fetchall()}

    for row in rows:
        appid = int(row[0])
        dev_str = row[8]  # developer 列
        if not dev_str:
            continue
        game_id = appid_to_id.get(appid)
        if not game_id:
            continue
        for d in dev_str.split(';'):
            d = d.strip()
            if d:
                all_devs.add(d)
                game_devs.append((game_id, d))

    dev_map = get_or_create_ids(cursor, "steam_developers", all_devs)
    print(f"    开发商总数: {len(dev_map)}")

    sql = """INSERT IGNORE INTO steam_game_developers (game_id, developer_id) VALUES (%s, %s)"""
    batch = []
    total = 0
    for game_id, dev_name in game_devs:
        dev_id = dev_map.get(dev_name)
        if dev_id:
            batch.append((game_id, dev_id))
            if len(batch) >= BATCH_SIZE:
                cursor.executemany(sql, batch)
                total += len(batch)
                batch = []
    if batch:
        cursor.executemany(sql, batch)
        total += len(batch)

    print(f"    steam_game_developers: 插入 {total} 条关联记录")


def import_publishers(cursor, rows):
    """导入 steam_publishers + steam_game_publishers"""
    print("  处理发行商(publishers)数据...")

    all_pubs = set()
    game_pubs = []

    cursor.execute("SELECT id, appid FROM steam_games")
    appid_to_id = {row[1]: row[0] for row in cursor.fetchall()}

    for row in rows:
        appid = int(row[0])
        pub_str = row[9]  # publisher 列
        if not pub_str:
            continue
        game_id = appid_to_id.get(appid)
        if not game_id:
            continue
        for p in pub_str.split(';'):
            p = p.strip()
            if p:
                all_pubs.add(p)
                game_pubs.append((game_id, p))

    pub_map = get_or_create_ids(cursor, "steam_publishers", all_pubs)
    print(f"    发行商总数: {len(pub_map)}")

    sql = """INSERT IGNORE INTO steam_game_publishers (game_id, publisher_id) VALUES (%s, %s)"""
    batch = []
    total = 0
    for game_id, pub_name in game_pubs:
        pub_id = pub_map.get(pub_name)
        if pub_id:
            batch.append((game_id, pub_id))
            if len(batch) >= BATCH_SIZE:
                cursor.executemany(sql, batch)
                total += len(batch)
                batch = []
    if batch:
        cursor.executemany(sql, batch)
        total += len(batch)

    print(f"    steam_game_publishers: 插入 {total} 条关联记录")


def main():
    print("=" * 60)
    print("  Steam 游戏数据 CSV → MySQL 导入工具")
    print("=" * 60)

    # 读取 CSV
    print(f"\n[1/3] 读取 CSV: {CSV_PATH}")
    rows = []
    with open(CSV_PATH, 'r', encoding='utf-8') as f:
        reader = csv.reader(f)
        header = next(reader)  # 跳过表头
        print(f"  CSV 表头: {header}")
        for row in reader:
            if len(row) >= 10:
                rows.append(row)
    print(f"  读取到 {len(rows)} 条记录")

    # 连接 MySQL
    print(f"\n[2/3] 连接 MySQL: {MYSQL_USER}@{MYSQL_HOST}:{MYSQL_PORT}/{MYSQL_DB}")
    conn = get_conn()
    cursor = conn.cursor()

    # 确保关联表存在
    print("\n[2.5/3] 确保关联表存在...")
    ensure_tables(cursor)
    conn.commit()

    # 确保 is_free 字段
    print("\n[3/3] 开始导入数据...")
    ensure_steam_games_has_is_free(cursor)
    conn.commit()

    # 导入 steam_games
    print("\n--- 导入 steam_games ---")
    t0 = time.time()
    total = import_steam_games(cursor, rows)
    conn.commit()
    print(f"  耗时: {time.time() - t0:.1f}s")

    # 导入 genres
    print("\n--- 导入 genres ---")
    t0 = time.time()
    import_genres(cursor, rows)
    conn.commit()
    print(f"  耗时: {time.time() - t0:.1f}s")

    # 导入 categories
    print("\n--- 导入 categories ---")
    t0 = time.time()
    import_categories(cursor, rows)
    conn.commit()
    print(f"  耗时: {time.time() - t0:.1f}s")

    # 导入 developers
    print("\n--- 导入 developers ---")
    t0 = time.time()
    import_developers(cursor, rows)
    conn.commit()
    print(f"  耗时: {time.time() - t0:.1f}s")

    # 导入 publishers
    print("\n--- 导入 publishers ---")
    t0 = time.time()
    import_publishers(cursor, rows)
    conn.commit()
    print(f"  耗时: {time.time() - t0:.1f}s")

    cursor.close()
    conn.close()

    print("\n" + "=" * 60)
    print("  导入完成！")
    print(f"  steam_games: {total} 条")
    print("=" * 60)


if __name__ == "__main__":
    main()
