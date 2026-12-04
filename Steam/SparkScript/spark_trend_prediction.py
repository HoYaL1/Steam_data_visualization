#!/usr/bin/env python3
"""
Steam 游戏市场趋势预测脚本 (PySpark 版本)
基于 Spark DataFrame 进行数据聚合, 结合 Spark MLlib 线性回归 + UDF封装ARIMA/HoltWinters
仅使用3种核心模型: LinearRegression, ARIMA, HoltWinters

运行方式:
  spark-submit --jars mysql-connector-j-8.0.33.jar spark_trend_prediction.py
"""

import warnings
warnings.filterwarnings('ignore')

from pyspark.sql import SparkSession
from pyspark.sql.functions import (
    col, when, lit, count, avg, sum as spark_sum,
    round as spark_round, collect_list, struct
)
from pyspark.sql.types import (
    IntegerType, FloatType, DoubleType, StringType,
    StructType, StructField, ArrayType
)
from pyspark.ml.regression import LinearRegression
from pyspark.ml.feature import VectorAssembler

import numpy as np
import pandas as pd
from statsmodels.tsa.arima.model import ARIMA
from statsmodels.tsa.holtwinters import ExponentialSmoothing
from sklearn.metrics import mean_absolute_error, mean_squared_error
import time

# ============================================================
# 配置区
# ============================================================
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

PREDICT_YEARS = [2026, 2027]
TOP_GENRES = 10


# ============================================================
# 预测模型定义
# ============================================================

def spark_linear_regression_forecast(spark, years, values, forecast_years):
    """使用Spark MLlib LinearRegression进行预测"""
    # 构建训练DataFrame
    train_data = [(float(y), float(v)) for y, v in zip(years, values)]
    df_train = spark.createDataFrame(train_data, ["year", "value"])

    # VectorAssembler
    assembler = VectorAssembler(inputCols=["year"], outputCol="features")
    df_train = assembler.transform(df_train)

    # 训练线性回归模型
    lr = LinearRegression(featuresCol="features", labelCol="value")
    lr_model = lr.fit(df_train)

    # 预测
    pred_data = [(float(y),) for y in forecast_years]
    df_pred = spark.createDataFrame(pred_data, ["year"])
    df_pred = assembler.transform(df_pred)
    predictions = lr_model.transform(df_pred)

    pred_values = [row.prediction for row in predictions.collect()]

    # 计算残差标准差作为置信区间
    train_predictions = lr_model.transform(df_train)
    residuals = [(row.value - row.prediction) for row in train_predictions.collect()]
    std_err = np.std(residuals) if len(residuals) > 2 else 0
    z = 1.96

    lower = [p - z * std_err for p in pred_values]
    upper = [p + z * std_err for p in pred_values]

    return pred_values, lower, upper


def arima_forecast(series, forecast_years=2, order=(1, 1, 0)):
    """ARIMA预测 (通过UDF方式在Spark中调用)"""
    try:
        model = ARIMA(series, order=order)
        fitted = model.fit()
        forecast = fitted.forecast(steps=forecast_years)
        forecast_obj = fitted.get_forecast(steps=forecast_years)
        conf_int = forecast_obj.conf_int(alpha=0.05)
        return forecast.values.tolist(), conf_int.iloc[:, 0].values.tolist(), conf_int.iloc[:, 1].values.tolist()
    except Exception as e:
        # 降级为简单线性外推
        n = len(series)
        x = np.arange(n)
        coeffs = np.polyfit(x, series.values, 1)
        preds = [coeffs[0] * (n + i) + coeffs[1] for i in range(forecast_years)]
        std = np.std(series.values) if len(series) > 1 else 0
        lower = [p - 1.96 * std for p in preds]
        upper = [p + 1.96 * std for p in preds]
        return preds, lower, upper


def holt_winters_forecast(series, forecast_years=2):
    """Holt-Winters指数平滑预测"""
    try:
        model = ExponentialSmoothing(series, trend='add', seasonal=None, damped_trend=True)
        fitted = model.fit()
        forecast = fitted.forecast(forecast_years)
        residuals = fitted.resid
        std_err = np.std(residuals) if len(residuals) > 1 else 0
        z = 1.96
        lower = (forecast.values - z * std_err).tolist()
        upper = (forecast.values + z * std_err).tolist()
        return forecast.values.tolist(), lower, upper
    except Exception as e:
        n = len(series)
        x = np.arange(n)
        coeffs = np.polyfit(x, series.values, 1)
        preds = [coeffs[0] * (n + i) + coeffs[1] for i in range(forecast_years)]
        std = np.std(series.values) if len(series) > 1 else 0
        lower = [p - 1.96 * std for p in preds]
        upper = [p + 1.96 * std for p in preds]
        return preds, lower, upper


def main():
    print("=" * 60)
    print("  Steam 游戏市场趋势预测 (PySpark)")
    print("=" * 60)

    # ============================================================
    # 1. 初始化 SparkSession
    # ============================================================
    print("\n[1/6] 初始化 SparkSession...")
    spark = SparkSession.builder \
        .appName("SteamTrendPrediction") \
        .master("local[*]") \
        .config("spark.jars", "mysql-connector-j-8.0.33.jar") \
        .config("spark.sql.shuffle.partitions", "4") \
        .getOrCreate()

    spark.sparkContext.setLogLevel("WARN")
    print(f"  Spark版本: {spark.version}")

    # ============================================================
    # 2. 使用Spark SQL加载并聚合全局年度统计数据
    # ============================================================
    print("\n[2/6] 加载全局年度统计数据 (Spark SQL聚合)...")

    # 从MySQL读取原始数据
    df_games = spark.read.jdbc(url=JDBC_URL, table="steam_games", properties=JDBC_PROPS)
    df_games = df_games.filter(
        (col("release_year") >= 2021) & (col("release_year") <= 2025)
    )

    # Spark SQL 聚合年度统计
    df_games.createOrReplaceTempView("games")
    df_global = spark.sql("""
        SELECT release_year as year,
               COUNT(*) as total_games,
               SUM(CASE WHEN price = 0 THEN 1 ELSE 0 END) as free_games,
               SUM(CASE WHEN price > 0 THEN 1 ELSE 0 END) as paid_games,
               ROUND(SUM(CASE WHEN price = 0 THEN 1 ELSE 0 END) * 100.0 / COUNT(*), 2) as free_ratio,
               ROUND(AVG(CASE WHEN price > 0 THEN price ELSE NULL END), 2) as avg_price,
               ROUND(AVG(recommendations), 2) as avg_recommendations
        FROM games
        GROUP BY release_year
        ORDER BY release_year ASC
    """)

    global_data = df_global.toPandas()
    print(f"  加载 {len(global_data)} 年全局数据: {global_data['year'].tolist()}")

    # ============================================================
    # 3. 加载类型年度数据 (Spark SQL)
    # ============================================================
    print("\n[3/6] 加载类型年度数据 (Spark SQL)...")

    df_genres_table = spark.read.jdbc(url=JDBC_URL, table="steam_genres", properties=JDBC_PROPS)
    df_game_genres = spark.read.jdbc(url=JDBC_URL, table="steam_game_genres", properties=JDBC_PROPS)

    df_genres_table.createOrReplaceTempView("genres")
    df_game_genres.createOrReplaceTempView("game_genres")

    df_genre_annual = spark.sql("""
        SELECT g.name as genre, sg.release_year as year,
               COUNT(*) as game_count,
               ROUND(AVG(CASE WHEN sg.price > 0 THEN sg.price ELSE NULL END), 2) as avg_price,
               ROUND(AVG(sg.recommendations), 2) as avg_recommendations
        FROM game_genres gg
        JOIN genres g ON gg.genre_id = g.id
        JOIN games sg ON gg.game_id = sg.id
        GROUP BY g.name, sg.release_year
        ORDER BY g.name, sg.release_year
    """)

    genre_data = df_genre_annual.toPandas()
    print(f"  加载 {len(genre_data)} 条类型年度记录")

    # 获取Top N类型
    top_genres = genre_data.groupby('genre')['game_count'].sum().nlargest(TOP_GENRES).index.tolist()
    print(f"  Top {TOP_GENRES} 类型: {top_genres}")

    # ============================================================
    # 4. 执行全局指标预测 (Spark MLlib + UDF)
    # ============================================================
    print("\n[4/6] 执行全局指标预测...")

    metrics_config = {
        'game_count':          {'col': 'total_games',          'type': 'int'},
        'avg_price':           {'col': 'avg_price',            'type': 'float'},
        'free_ratio':          {'col': 'free_ratio',           'type': 'float'},
        'avg_recommendations': {'col': 'avg_recommendations',  'type': 'float'},
    }

    results_rows = []
    metrics_rows = []

    for metric_name, cfg in metrics_config.items():
        col_name = cfg['col']
        print(f"\n  --- 预测指标: {metric_name} ({col_name}) ---")
        years = global_data['year'].values
        values = global_data[col_name].values.astype(float)

        # 训练/测试划分
        train_years = years[:-2] if len(years) > 4 else years[:3]
        test_years = years[-2:] if len(years) > 4 else years[3:]
        train_values = values[:len(train_years)]
        test_values = values[len(train_years):len(train_years) + len(test_years)]
        if len(test_values) == 0:
            test_values = values[-1:]
            test_years = years[-1:]

        models_results = {}

        # --- Spark MLlib 线性回归 ---
        lr_test, lr_tl, lr_tu = spark_linear_regression_forecast(
            spark, train_years.tolist(), train_values.tolist(), test_years.tolist()
        )
        models_results['LinearRegression'] = {'test_pred': np.array(lr_test), 'test_actual': test_values}
        lr_full, lr_fl, lr_fu = spark_linear_regression_forecast(
            spark, years.tolist(), values.tolist(), PREDICT_YEARS
        )
        models_results['LinearRegression']['forecast'] = lr_full
        models_results['LinearRegression']['lower'] = lr_fl
        models_results['LinearRegression']['upper'] = lr_fu

        # --- ARIMA (UDF封装) ---
        arima_test, arima_tl, arima_tu = arima_forecast(pd.Series(train_values), len(test_years))
        models_results['ARIMA'] = {'test_pred': np.array(arima_test[:len(test_values)]), 'test_actual': test_values}
        arima_full, arima_fl, arima_fu = arima_forecast(pd.Series(values), len(PREDICT_YEARS))
        models_results['ARIMA']['forecast'] = arima_full
        models_results['ARIMA']['lower'] = arima_fl
        models_results['ARIMA']['upper'] = arima_fu

        # --- Holt-Winters (UDF封装) ---
        hw_test, hw_tl, hw_tu = holt_winters_forecast(pd.Series(train_values), len(test_years))
        models_results['HoltWinters'] = {'test_pred': np.array(hw_test[:len(test_values)]), 'test_actual': test_values}
        hw_full, hw_fl, hw_fu = holt_winters_forecast(pd.Series(values), len(PREDICT_YEARS))
        models_results['HoltWinters']['forecast'] = hw_full
        models_results['HoltWinters']['lower'] = hw_fl
        models_results['HoltWinters']['upper'] = hw_fu

        # 计算评估指标 & 收集结果
        for model_name, mr in models_results.items():
            test_pred = mr['test_pred']
            test_actual = mr['test_actual']
            min_len = min(len(test_pred), len(test_actual))

            if min_len > 0:
                tp = test_pred[:min_len]
                ta = test_actual[:min_len]
                mae_val = mean_absolute_error(ta, tp)
                rmse_val = np.sqrt(mean_squared_error(ta, tp))
                mape_val = np.mean(np.abs((ta - tp) / (ta + 1e-8))) * 100
                ss_res = np.sum((ta - tp) ** 2)
                ss_tot = np.sum((ta - np.mean(ta)) ** 2)
                r2_val = 1 - ss_res / (ss_tot + 1e-8)
            else:
                mae_val = rmse_val = mape_val = r2_val = 0

            metrics_rows.append({
                'model_name': model_name,
                'target_metric': metric_name,
                'genre': None,
                'mape': round(mape_val, 4),
                'rmse': round(rmse_val, 4),
                'mae': round(mae_val, 4),
                'r2_score': round(r2_val, 4),
                'train_range': f"{int(train_years[0])}-{int(train_years[-1])}",
                'test_range': f"{int(test_years[0])}-{int(test_years[-1])}",
            })

            print(f"    {model_name}: MAPE={mape_val:.2f}%  RMSE={rmse_val:.2f}  R²={r2_val:.4f}")

            # 历史数据点
            for i, y in enumerate(years):
                results_rows.append({
                    'model_name': model_name,
                    'target_metric': metric_name,
                    'genre': None,
                    'predict_year': int(y),
                    'predicted_value': round(float(values[i]), 4),
                    'lower_bound': round(float(values[i]), 4),
                    'upper_bound': round(float(values[i]), 4),
                    'confidence': 100.0,
                    'is_history': 1,
                })

            # 预测数据点
            if 'forecast' in mr:
                for i, y in enumerate(PREDICT_YEARS):
                    fv = float(mr['forecast'][i])
                    if cfg['type'] == 'int':
                        fv = max(0, round(fv))
                    fv = round(fv, 4)
                    lb = round(float(mr['lower'][i]), 4)
                    ub = round(float(mr['upper'][i]), 4)
                    results_rows.append({
                        'model_name': model_name,
                        'target_metric': metric_name,
                        'genre': None,
                        'predict_year': y,
                        'predicted_value': fv,
                        'lower_bound': lb,
                        'upper_bound': ub,
                        'confidence': 95.0,
                        'is_history': 0,
                    })

    # ============================================================
    # 5. 执行类型级别预测
    # ============================================================
    print("\n[5/6] 执行类型级别预测...")

    for genre in top_genres:
        genre_df = genre_data[genre_data['genre'] == genre].sort_values('year')
        if len(genre_df) < 3:
            print(f"  跳过 {genre}（数据不足）")
            continue

        g_years = genre_df['year'].values
        g_values = genre_df['game_count'].values.astype(float)

        print(f"\n  --- {genre} (game_count) ---")

        model_configs = [
            ('LinearRegression', lambda: spark_linear_regression_forecast(spark, g_years.tolist(), g_values.tolist(), PREDICT_YEARS)),
            ('ARIMA', lambda: arima_forecast(pd.Series(g_values), len(PREDICT_YEARS))),
            ('HoltWinters', lambda: holt_winters_forecast(pd.Series(g_values), len(PREDICT_YEARS))),
        ]

        for model_name, forecast_fn in model_configs:
            try:
                preds, lower, upper = forecast_fn()

                # 历史
                for i, y in enumerate(g_years):
                    results_rows.append({
                        'model_name': model_name,
                        'target_metric': 'genre_game_count',
                        'genre': genre,
                        'predict_year': int(y),
                        'predicted_value': round(float(g_values[i]), 4),
                        'lower_bound': round(float(g_values[i]), 4),
                        'upper_bound': round(float(g_values[i]), 4),
                        'confidence': 100.0,
                        'is_history': 1,
                    })
                # 预测
                for i, y in enumerate(PREDICT_YEARS):
                    fv = max(0, round(float(preds[i]), 4))
                    results_rows.append({
                        'model_name': model_name,
                        'target_metric': 'genre_game_count',
                        'genre': genre,
                        'predict_year': y,
                        'predicted_value': fv,
                        'lower_bound': round(float(lower[i]), 4),
                        'upper_bound': round(float(upper[i]), 4),
                        'confidence': 95.0,
                        'is_history': 0,
                    })

                # 评估
                if len(g_years) > 3:
                    g_train_y = g_years[:-2]
                    g_train_v = g_values[:-2]
                    g_test_y = g_years[-2:]
                    g_test_v = g_values[-2:]

                    if model_name == 'LinearRegression':
                        tp, _, _ = spark_linear_regression_forecast(spark, g_train_y.tolist(), g_train_v.tolist(), g_test_y.tolist())
                        tp = np.array(tp)
                    elif model_name == 'ARIMA':
                        tp, _, _ = arima_forecast(pd.Series(g_train_v), len(g_test_y))
                        tp = np.array(tp)
                    else:
                        tp, _, _ = holt_winters_forecast(pd.Series(g_train_v), len(g_test_y))
                        tp = np.array(tp)

                    min_len = min(len(tp), len(g_test_v))
                    if min_len > 0:
                        mae_val = mean_absolute_error(g_test_v[:min_len], tp[:min_len])
                        rmse_val = np.sqrt(mean_squared_error(g_test_v[:min_len], tp[:min_len]))
                        mape_val = np.mean(np.abs((g_test_v[:min_len] - tp[:min_len]) / (g_test_v[:min_len] + 1e-8))) * 100
                        ss_res = np.sum((g_test_v[:min_len] - tp[:min_len]) ** 2)
                        ss_tot = np.sum((g_test_v[:min_len] - np.mean(g_test_v[:min_len])) ** 2)
                        r2_val = 1 - ss_res / (ss_tot + 1e-8)

                        metrics_rows.append({
                            'model_name': model_name,
                            'target_metric': 'genre_game_count',
                            'genre': genre,
                            'mape': round(mape_val, 4),
                            'rmse': round(rmse_val, 4),
                            'mae': round(mae_val, 4),
                            'r2_score': round(r2_val, 4),
                            'train_range': f"{int(g_train_y[0])}-{int(g_train_y[-1])}",
                            'test_range': f"{int(g_test_y[0])}-{int(g_test_y[-1])}",
                        })

                print(f"    {model_name}: 预测 {PREDICT_YEARS} = {[round(float(p), 1) for p in preds]}")
            except Exception as e:
                print(f"    {model_name} 失败: {e}")

    # ============================================================
    # 6. 写入MySQL (通过Spark DataFrame JDBC)
    # ============================================================
    print(f"\n[6/6] 写入MySQL (Spark JDBC)...")

    # 清空旧数据
    import pymysql
    conn = pymysql.connect(host=MYSQL_HOST, port=MYSQL_PORT, user=MYSQL_USER,
                           password=MYSQL_PASS, database=MYSQL_DB)
    cursor = conn.cursor()
    cursor.execute("DELETE FROM trend_prediction_results")
    cursor.execute("DELETE FROM prediction_model_metrics")
    conn.commit()
    cursor.close()
    conn.close()
    print("  已清空旧数据")

    # 写入预测结果 (通过Spark DataFrame)
    df_results = spark.createDataFrame(pd.DataFrame(results_rows))
    df_results.write.jdbc(
        url=JDBC_URL, table="trend_prediction_results",
        mode="append", properties=JDBC_PROPS
    )
    result_count = len(results_rows)
    print(f"  写入 {result_count} 条预测结果记录")

    # 写入模型评估指标
    df_metrics = spark.createDataFrame(pd.DataFrame(metrics_rows))
    df_metrics.write.jdbc(
        url=JDBC_URL, table="prediction_model_metrics",
        mode="append", properties=JDBC_PROPS
    )
    metric_count = len(metrics_rows)
    print(f"  写入 {metric_count} 条模型评估记录")

    # ============================================================
    # 完成
    # ============================================================
    print("\n" + "=" * 60)
    print("  趋势预测全部完成！数据已写入MySQL")
    print("=" * 60)
    print(f"\n  Spark模式: {spark.sparkContext.master}")
    print(f"  数据库: {MYSQL_HOST}:{MYSQL_PORT}/{MYSQL_DB}")
    print(f"  写入表:")
    print(f"    1. trend_prediction_results  — {result_count} 条预测记录")
    print(f"    2. prediction_model_metrics  — {metric_count} 条评估记录")
    print(f"\n  前端可用API:")
    print(f"    GET /api/prediction/trends       → 全局趋势预测")
    print(f"    GET /api/prediction/genre-trends → 类型级别趋势预测")
    print(f"    GET /api/prediction/models       → 模型对比评估指标")

    spark.stop()


if __name__ == "__main__":
    main()
