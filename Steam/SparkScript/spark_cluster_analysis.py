#!/usr/bin/env python3
"""
Steam 游戏市场聚类分析 (PySpark MLlib 版本)
使用 Spark MLlib 的 KMeans 实现分布式聚类
特征: [price, log_recommendations, release_year, is_free]
标准化后训练, 聚类数 K=4

运行方式:
  spark-submit --jars mysql-connector-j-8.0.33.jar spark_cluster_analysis.py
"""

from pyspark.sql import SparkSession
from pyspark.sql.functions import (
    col, when, lit, log1p, udf, round as spark_round, count, avg, sum as spark_sum
)
from pyspark.sql.types import IntegerType, FloatType, DoubleType
from pyspark.ml.feature import VectorAssembler, StandardScaler, PCA
from pyspark.ml.clustering import KMeans
from pyspark.ml.evaluation import ClusteringEvaluator
import time

# ============================================================
# 配置区
# ============================================================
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

FINAL_K = 4  # 最终聚类数


def main():
    print("=" * 60)
    print("  Steam 游戏市场聚类分析 (PySpark MLlib)")
    print("=" * 60)

    # ============================================================
    # 1. 初始化 SparkSession
    # ============================================================
    print("\n[1/7] 初始化 SparkSession...")
    spark = SparkSession.builder \
        .appName("SteamMarketClusterAnalysis") \
        .master("local[*]") \
        .config("spark.jars", "mysql-connector-j-8.0.33.jar") \
        .config("spark.sql.shuffle.partitions", "4") \
        .getOrCreate()

    spark.sparkContext.setLogLevel("WARN")
    print(f"  Spark版本: {spark.version}")
    print(f"  运行模式: {spark.sparkContext.master}")

    # ============================================================
    # 2. 加载数据
    # ============================================================
    print(f"\n[2/7] 加载数据: {CSV_PATH}")
    t0 = time.time()

    df = spark.read.csv(CSV_PATH, header=True, inferSchema=True, encoding="utf-8")
    total_count = df.count()
    print(f"  数据加载完成: {total_count} 条记录, {len(df.columns)} 个字段, 耗时 {time.time()-t0:.1f}s")

    # ============================================================
    # 3. 特征工程
    # ============================================================
    print("\n[3/7] 特征工程...")

    cols = df.columns
    # 构建特征列
    df_features = df.select(
        col(cols[0]).cast(IntegerType()).alias("appid"),
        col(cols[1]).alias("name"),
        col(cols[2]).cast(IntegerType()).alias("release_year"),
        col(cols[4]).alias("genres"),
        col(cols[6]).cast(FloatType()).alias("price"),
        col(cols[7]).cast(IntegerType()).alias("recommendations"),
    )

    # 计算衍生特征
    df_features = df_features \
        .withColumn("is_free", when(col("price") == 0, lit(1.0)).otherwise(lit(0.0))) \
        .withColumn("log_recommendations", log1p(col("recommendations").cast(DoubleType()))) \
        .withColumn("price", col("price").cast(DoubleType())) \
        .withColumn("release_year", col("release_year").cast(DoubleType()))

    # 过滤无效数据
    df_features = df_features.filter(
        col("appid").isNotNull() &
        col("price").isNotNull() &
        col("release_year").isNotNull() &
        col("recommendations").isNotNull()
    )

    feature_count = df_features.count()
    print(f"  有效样本数: {feature_count}")
    print(f"  特征维度: 4维 (price, log_recommendations, release_year, is_free)")

    # ============================================================
    # 4. 特征标准化 (StandardScaler)
    # ============================================================
    print("\n[4/7] 特征标准化...")

    # 组装特征向量
    assembler = VectorAssembler(
        inputCols=["price", "log_recommendations", "release_year", "is_free"],
        outputCol="raw_features"
    )
    df_assembled = assembler.transform(df_features)

    # StandardScaler 标准化
    scaler = StandardScaler(
        inputCol="raw_features",
        outputCol="features",
        withMean=True,
        withStd=True
    )
    scaler_model = scaler.fit(df_assembled)
    df_scaled = scaler_model.transform(df_assembled)

    print(f"  StandardScaler 均值: {scaler_model.mean}")
    print(f"  StandardScaler 标准差: {scaler_model.std}")

    # ============================================================
    # 5. 轮廓系数评估最优K + KMeans聚类
    # ============================================================
    print("\n[5/7] K-Means 聚类...")

    # 轮廓系数评估
    print("  轮廓系数评估中...")
    evaluator = ClusteringEvaluator(
        predictionCol="prediction",
        featuresCol="features",
        metricName="silhouette"
    )

    best_k = FINAL_K
    best_score = -1
    for k in range(2, 10):
        km = KMeans(k=k, seed=42, featuresCol="features", predictionCol="prediction")
        model = km.fit(df_scaled)
        predictions = model.transform(df_scaled)
        score = evaluator.evaluate(predictions)
        print(f"    K={k}, 轮廓系数={score:.4f}")
        if score > best_score:
            best_score = score
            best_k_auto = k

    print(f"\n  >>> 自动最优K={best_k_auto} (轮廓系数: {best_score:.4f})")
    print(f"  >>> 实际使用K={FINAL_K}")

    # 最终聚类
    kmeans = KMeans(k=FINAL_K, seed=42, featuresCol="features", predictionCol="cluster_id")
    kmeans_model = kmeans.fit(df_scaled)
    df_clustered = kmeans_model.transform(df_scaled)

    # 输出聚类中心
    centers = kmeans_model.clusterCenters()
    print(f"\n  聚类中心 (标准化后):")
    for i, c in enumerate(centers):
        print(f"    聚类{i}: {[round(x, 4) for x in c]}")

    # ============================================================
    # 6. PCA 降维 (2D可视化坐标)
    # ============================================================
    print("\n[6/7] PCA降维...")

    pca = PCA(k=2, inputCol="features", outputCol="pca_features")
    pca_model = pca.fit(df_scaled)
    df_pca = pca_model.transform(df_clustered)

    explained_variance = pca_model.explainedVariance
    print(f"  PCA解释方差: PC1={explained_variance[0]*100:.1f}%, PC2={explained_variance[1]*100:.1f}%")

    # 提取PCA坐标
    from pyspark.sql.functions import element_at
    from pyspark.ml.functions import vector_to_array

    df_pca = df_pca.withColumn("pca_array", vector_to_array("pca_features"))
    df_pca = df_pca.withColumn("coord_x", col("pca_array")[0]) \
                   .withColumn("coord_y", col("pca_array")[1])

    # ============================================================
    # 7. 写入 MySQL
    # ============================================================
    print("\n[7/7] 写入MySQL...")

    # --- 7a. 聚类画像表 game_market_cluster_analysis ---
    print("  写入 game_market_cluster_analysis...")

    df_profile = df_clustered.groupBy("cluster_id").agg(
        count("*").alias("game_count"),
        spark_round(avg("price"), 2).alias("avg_price"),
        spark_round(avg(col("recommendations").cast(DoubleType())), 2).alias("avg_recommendations"),
        spark_round(avg("release_year"), 2).alias("avg_release_year"),
        spark_round(avg("is_free"), 4).alias("free_ratio"),
    )

    # 自动标注聚类名称
    df_profile = df_profile.withColumn(
        "cluster_name",
        when(col("free_ratio") > 0.9, lit("完全免费游戏"))
        .when(col("avg_recommendations") > 10000, lit("3A级现象级大作"))
        .when(col("avg_release_year") > 2024, lit("新锐潜力游戏"))
        .otherwise(lit("平价独立游戏"))
    )

    df_profile.select(
        "cluster_id", "cluster_name", "avg_price",
        "avg_recommendations", "avg_release_year", "free_ratio"
    ).write.jdbc(
        url=JDBC_URL, table="game_market_cluster_analysis",
        mode="overwrite", properties=JDBC_PROPS
    )
    print(f"  >>> 写入 {df_profile.count()} 条画像记录")

    # 打印聚类概况
    df_profile.show(truncate=False)

    # --- 7b. 游戏聚类标签表 game_cluster_label ---
    print("  写入 game_cluster_label...")

    df_labels = df_clustered.select(
        "appid", "name", "cluster_id", "price",
        col("recommendations").cast(IntegerType()),
        col("release_year").cast(IntegerType()),
        col("is_free").cast(IntegerType())
    )

    df_labels.write.jdbc(
        url=JDBC_URL, table="game_cluster_label",
        mode="overwrite", properties=JDBC_PROPS
    )
    label_count = df_labels.count()
    print(f"  >>> 写入 {label_count} 条标签记录")

    # --- 7c. 降维坐标表 game_cluster_coords ---
    print("  写入 game_cluster_coords...")

    df_coords = df_pca.select(
        "appid",
        "cluster_id",
        spark_round("coord_x", 6).alias("coord_x"),
        spark_round("coord_y", 6).alias("coord_y")
    )

    df_coords.write.jdbc(
        url=JDBC_URL, table="game_cluster_coords",
        mode="overwrite", properties=JDBC_PROPS
    )
    coord_count = df_coords.count()
    print(f"  >>> 写入 {coord_count} 条坐标记录")

    # ============================================================
    # 完成
    # ============================================================
    print("\n" + "=" * 60)
    print("  聚类分析全部完成！数据已写入MySQL")
    print("=" * 60)
    print(f"\n  Spark模式: {spark.sparkContext.master}")
    print(f"  数据库: {MYSQL_HOST}:{MYSQL_PORT}/{MYSQL_DB}")
    print(f"  写入表:")
    print(f"    1. game_market_cluster_analysis  — {FINAL_K} 条画像记录")
    print(f"    2. game_cluster_label           — {label_count} 条标签记录")
    print(f"    3. game_cluster_coords          — {coord_count} 条坐标记录")
    print(f"\n  Scaler参数 (可导出至Go后端复用):")
    print(f"    mean  = {[round(x, 2) for x in scaler_model.mean.toArray()]}")
    print(f"    scale = {[round(x, 2) for x in scaler_model.std.toArray()]}")
    print(f"\n  聚类中心 (标准化后):")
    for i, c in enumerate(centers):
        print(f"    {i}: {[round(x, 2) for x in c]}")

    spark.stop()


if __name__ == "__main__":
    main()
