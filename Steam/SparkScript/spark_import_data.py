#!/usr/bin/env python3
"""
Steam 游戏数据 CSV 导入脚本 (PySpark 版本)
基于 Spark DataFrame 实现大规模数据的分布式加载与写入
从 DataSource/a_steam_data_2021_2025.csv 导入到 MySQL
"""

from pyspark.sql import SparkSession
from pyspark.sql.functions import (
    col, when, lit, split, explode, trim, monotonically_increasing_id
)
from pyspark.sql.types import (
    StructType, StructField, IntegerType, StringType, FloatType
)
import time

# ===== 配置 =====
CSV_PATH = r"E:\A毕业设计\Steam\DataSource\a_steam_data_2021_2025.csv"
MYSQL_HOST = "192.168.79.101"
MYSQL_PORT = 3306
MYSQL_USER = "steamer"
MYSQL_PASS = "123456"
MYSQL_DB = "steam"

JDBC_URL = f"jdbc:mysql://{MYSQL_HOST}:{MYSQL_PORT}/{MYSQL_DB}?useUnicode=true&characterEncoding=utf8mb4&useSSL=false&allowPublicKeyRetrieval=true"
JDBC_PROPS = {
    "user": MYSQL_USER,
    "password": MYSQL_PASS,
    "driver": "com.mysql.cj.jdbc.Driver"
}


def main():
    print("=" * 60)
    print("  Steam 游戏数据 CSV → MySQL 导入工具 (PySpark)")
    print("=" * 60)

    # ============================================================
    # 1. 初始化 SparkSession
    # ============================================================
    print("\n[1/6] 初始化 SparkSession...")
    spark = SparkSession.builder \
        .appName("SteamDataImport") \
        .master("local[*]") \
        .config("spark.jars", "mysql-connector-j-8.0.33.jar") \
        .config("spark.sql.shuffle.partitions", "4") \
        .getOrCreate()

    spark.sparkContext.setLogLevel("WARN")
    print(f"  Spark版本: {spark.version}")

    # ============================================================
    # 2. 读取 CSV 数据
    # ============================================================
    print(f"\n[2/6] 读取 CSV: {CSV_PATH}")
    t0 = time.time()

    df_raw = spark.read.csv(CSV_PATH, header=True, inferSchema=True, encoding="utf-8")
    total_count = df_raw.count()
    print(f"  读取到 {total_count} 条记录, 耗时 {time.time()-t0:.1f}s")
    print(f"  字段: {df_raw.columns}")

    # ============================================================
    # 3. 数据清洗与转换 —— 构建 steam_games 表数据
    # ============================================================
    print("\n[3/6] 数据清洗与转换...")

    # 标准化列名（CSV列名可能有差异，按位置索引）
    cols = df_raw.columns
    # 预期顺序: appid, name, release_year, release_date, genres, categories, price, recommendations, developer, publisher
    df_games = df_raw.select(
        col(cols[0]).cast(IntegerType()).alias("appid"),
        col(cols[1]).cast(StringType()).alias("name"),
        col(cols[2]).cast(IntegerType()).alias("release_year"),
        col(cols[3]).cast(StringType()).alias("release_date"),
        col(cols[4]).cast(StringType()).alias("genres"),
        col(cols[5]).cast(StringType()).alias("categories"),
        col(cols[6]).cast(FloatType()).alias("price"),
        col(cols[7]).cast(IntegerType()).alias("recommendations"),
        col(cols[8]).cast(StringType()).alias("developer"),
        col(cols[9]).cast(StringType()).alias("publisher"),
    )

    # 计算 is_free 字段
    df_games = df_games.withColumn(
        "is_free",
        when(col("price") == 0, lit(1)).otherwise(lit(0))
    )

    # 过滤无效数据
    df_games = df_games.filter(col("appid").isNotNull() & (col("appid") > 0))

    # 用于写入 steam_games 的数据
    df_steam_games = df_games.select(
        "appid", "name", "release_year", "release_date",
        "price", "recommendations", "is_free"
    ).dropDuplicates(["appid"])

    print(f"  有效游戏数: {df_steam_games.count()}")

    # ============================================================
    # 4. 写入 steam_games 表
    # ============================================================
    print("\n[4/6] 写入 steam_games 表...")
    t0 = time.time()

    df_steam_games.write.jdbc(
        url=JDBC_URL,
        table="steam_games",
        mode="overwrite",
        properties=JDBC_PROPS
    )
    print(f"  steam_games 写入完成, 耗时 {time.time()-t0:.1f}s")

    # 重新读取 steam_games 获取自增ID映射
    df_game_ids = spark.read.jdbc(
        url=JDBC_URL,
        table="steam_games",
        properties=JDBC_PROPS
    ).select("id", "appid")

    # ============================================================
    # 5. 处理关联表（genres, categories, developers, publishers）
    # ============================================================
    print("\n[5/6] 处理关联表...")

    # --- Genres ---
    print("  处理 genres...")
    t0 = time.time()

    df_genres_exploded = df_games.select("appid", "genres") \
        .filter(col("genres").isNotNull()) \
        .withColumn("genre", explode(split(col("genres"), ";"))) \
        .withColumn("genre", trim(col("genre"))) \
        .filter(col("genre") != "")

    # 构建类型字典
    df_genre_dict = df_genres_exploded.select("genre").distinct() \
        .withColumn("genre_id", monotonically_increasing_id() + 1)

    # 写入 steam_genres
    df_genre_dict.select(
        col("genre_id").alias("id"),
        col("genre").alias("name")
    ).write.jdbc(url=JDBC_URL, table="steam_genres", mode="overwrite", properties=JDBC_PROPS)

    # 构建 steam_game_genres 关联
    df_game_genre_rel = df_genres_exploded \
        .join(df_game_ids, "appid") \
        .join(df_genre_dict, "genre") \
        .select(
            col("id").alias("game_id"),
            col("genre_id")
        ).dropDuplicates(["game_id", "genre_id"])

    df_game_genre_rel.write.jdbc(
        url=JDBC_URL, table="steam_game_genres", mode="overwrite", properties=JDBC_PROPS
    )
    print(f"    genres: {df_genre_dict.count()} 个类型, "
          f"{df_game_genre_rel.count()} 条关联, 耗时 {time.time()-t0:.1f}s")

    # --- Categories ---
    print("  处理 categories...")
    t0 = time.time()

    df_cats_exploded = df_games.select("appid", "categories") \
        .filter(col("categories").isNotNull()) \
        .withColumn("category", explode(split(col("categories"), ";"))) \
        .withColumn("category", trim(col("category"))) \
        .filter(col("category") != "")

    df_cat_dict = df_cats_exploded.select("category").distinct() \
        .withColumn("category_id", monotonically_increasing_id() + 1)

    df_cat_dict.select(
        col("category_id").alias("id"),
        col("category").alias("name")
    ).write.jdbc(url=JDBC_URL, table="steam_categories", mode="overwrite", properties=JDBC_PROPS)

    df_game_cat_rel = df_cats_exploded \
        .join(df_game_ids, "appid") \
        .join(df_cat_dict, "category") \
        .select(
            col("id").alias("game_id"),
            col("category_id")
        ).dropDuplicates(["game_id", "category_id"])

    df_game_cat_rel.write.jdbc(
        url=JDBC_URL, table="steam_game_categories", mode="overwrite", properties=JDBC_PROPS
    )
    print(f"    categories: {df_cat_dict.count()} 个分类, "
          f"{df_game_cat_rel.count()} 条关联, 耗时 {time.time()-t0:.1f}s")

    # --- Developers ---
    print("  处理 developers...")
    t0 = time.time()

    df_devs_exploded = df_games.select("appid", "developer") \
        .filter(col("developer").isNotNull()) \
        .withColumn("dev", explode(split(col("developer"), ";"))) \
        .withColumn("dev", trim(col("dev"))) \
        .filter(col("dev") != "")

    df_dev_dict = df_devs_exploded.select("dev").distinct() \
        .withColumn("developer_id", monotonically_increasing_id() + 1)

    df_dev_dict.select(
        col("developer_id").alias("id"),
        col("dev").alias("name")
    ).write.jdbc(url=JDBC_URL, table="steam_developers", mode="overwrite", properties=JDBC_PROPS)

    df_game_dev_rel = df_devs_exploded \
        .join(df_game_ids, "appid") \
        .join(df_dev_dict, "dev") \
        .select(
            col("id").alias("game_id"),
            col("developer_id")
        ).dropDuplicates(["game_id", "developer_id"])

    df_game_dev_rel.write.jdbc(
        url=JDBC_URL, table="steam_game_developers", mode="overwrite", properties=JDBC_PROPS
    )
    print(f"    developers: {df_dev_dict.count()} 个开发商, "
          f"{df_game_dev_rel.count()} 条关联, 耗时 {time.time()-t0:.1f}s")

    # --- Publishers ---
    print("  处理 publishers...")
    t0 = time.time()

    df_pubs_exploded = df_games.select("appid", "publisher") \
        .filter(col("publisher").isNotNull()) \
        .withColumn("pub", explode(split(col("publisher"), ";"))) \
        .withColumn("pub", trim(col("pub"))) \
        .filter(col("pub") != "")

    df_pub_dict = df_pubs_exploded.select("pub").distinct() \
        .withColumn("publisher_id", monotonically_increasing_id() + 1)

    df_pub_dict.select(
        col("publisher_id").alias("id"),
        col("pub").alias("name")
    ).write.jdbc(url=JDBC_URL, table="steam_publishers", mode="overwrite", properties=JDBC_PROPS)

    df_game_pub_rel = df_pubs_exploded \
        .join(df_game_ids, "appid") \
        .join(df_pub_dict, "pub") \
        .select(
            col("id").alias("game_id"),
            col("publisher_id")
        ).dropDuplicates(["game_id", "publisher_id"])

    df_game_pub_rel.write.jdbc(
        url=JDBC_URL, table="steam_game_publishers", mode="overwrite", properties=JDBC_PROPS
    )
    print(f"    publishers: {df_pub_dict.count()} 个发行商, "
          f"{df_game_pub_rel.count()} 条关联, 耗时 {time.time()-t0:.1f}s")

    # ============================================================
    # 6. 完成
    # ============================================================
    print("\n[6/6] 导入完成！")
    print("=" * 60)
    print(f"  Spark模式: {spark.sparkContext.master}")
    print(f"  数据源: {CSV_PATH}")
    print(f"  目标数据库: {MYSQL_HOST}:{MYSQL_PORT}/{MYSQL_DB}")
    print(f"  游戏总数: {df_steam_games.count()}")
    print("=" * 60)

    spark.stop()


if __name__ == "__main__":
    main()
