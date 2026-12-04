-- ============================================================
-- Steam 趋势预测结果表
-- 支撑可视化: F1市场趋势预测 / F2类型热度预测 / F3模型对比
-- ============================================================
CREATE TABLE IF NOT EXISTS trend_prediction_results (
    id              BIGINT AUTO_INCREMENT PRIMARY KEY,
    model_name      VARCHAR(50) NOT NULL COMMENT '模型名: ARIMA/LinearRegression/MovingAvg/Prophet',
    target_metric   VARCHAR(50) NOT NULL COMMENT '预测指标: game_count/avg_price/free_ratio/avg_recommendations',
    genre           VARCHAR(100) DEFAULT NULL COMMENT '类型名，NULL=全局',
    predict_year    INT NOT NULL COMMENT '预测年份',
    predicted_value DECIMAL(15,4) NOT NULL COMMENT '预测值',
    lower_bound     DECIMAL(15,4) DEFAULT NULL COMMENT '置信下界',
    upper_bound     DECIMAL(15,4) DEFAULT NULL COMMENT '置信上界',
    confidence      DECIMAL(5,2) DEFAULT NULL COMMENT '置信度(%)',
    is_history      TINYINT(1) NOT NULL DEFAULT 0 COMMENT '0=预测值 1=历史实际值(用于前端画图)',
    created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_model_metric_genre_year (model_name, target_metric, genre, predict_year),
    INDEX idx_target_metric (target_metric),
    INDEX idx_genre (genre(50))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='趋势预测结果表';

-- ============================================================
-- 预测模型评估指标表
-- 支撑可视化: F3 模型对比展示
-- ============================================================
CREATE TABLE IF NOT EXISTS prediction_model_metrics (
    id              BIGINT AUTO_INCREMENT PRIMARY KEY,
    model_name      VARCHAR(50) NOT NULL COMMENT '模型名',
    target_metric   VARCHAR(50) NOT NULL COMMENT '预测指标',
    genre           VARCHAR(100) DEFAULT NULL COMMENT '类型名，NULL=全局',
    mape            DECIMAL(8,4) DEFAULT NULL COMMENT '平均绝对百分比误差',
    rmse            DECIMAL(15,4) DEFAULT NULL COMMENT '均方根误差',
    mae             DECIMAL(15,4) DEFAULT NULL COMMENT '平均绝对误差',
    r2_score        DECIMAL(8,4) DEFAULT NULL COMMENT 'R²决定系数',
    train_range     VARCHAR(50) DEFAULT NULL COMMENT '训练数据年份范围',
    test_range      VARCHAR(50) DEFAULT NULL COMMENT '测试数据年份范围',
    created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_model_metric_genre (model_name, target_metric, genre(50))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='预测模型评估指标表';
