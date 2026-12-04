package DataBase

import (
	"Steam/DataBase/model"
	"fmt"
	"log/slog"
	"math"
)

// GetGlobalPredictionTrends 获取全局趋势预测数据
// modelName 为 "all" 时返回所有模型数据，为空时默认 LinearRegression
func GetGlobalPredictionTrends(modelName string) ([]model.PredictionResult, error) {
	if modelName == "" {
		modelName = "LinearRegression"
	}
	var results []model.PredictionResult
	q := SteamDB.Table("trend_prediction_results").Where("genre IS NULL")
	if modelName != "all" {
		q = q.Where("model_name = ?", modelName)
	}
	err := q.Order("target_metric, model_name, predict_year").Scan(&results).Error

	if err != nil {
		slog.Error("获取全局趋势预测失败", "error", err)
		return nil, fmt.Errorf("获取全局趋势预测失败")
	}
	return results, nil
}

// GetGenrePredictionTrends 获取类型级别趋势预测数据
func GetGenrePredictionTrends(modelName string) ([]model.PredictionResult, error) {
	if modelName == "" {
		modelName = "LinearRegression"
	}
	var results []model.PredictionResult
	err := SteamDB.Table("trend_prediction_results").
		Where("model_name = ? AND target_metric = ? AND genre IS NOT NULL", modelName, "genre_game_count").
		Order("genre, predict_year").
		Scan(&results).Error

	if err != nil {
		slog.Error("获取类型趋势预测失败", "error", err)
		return nil, fmt.Errorf("获取类型趋势预测失败")
	}
	return results, nil
}

// GetPredictionModelMetrics 获取预测模型评估指标
func GetPredictionModelMetrics(targetMetric string) ([]model.PredictionModelMetric, error) {
	var metrics []model.PredictionModelMetric
	q := SteamDB.Table("prediction_model_metrics")
	if targetMetric != "" {
		q = q.Where("target_metric = ?", targetMetric)
	}
	err := q.Order("target_metric, model_name").Scan(&metrics).Error
	if err != nil {
		slog.Error("获取预测模型指标失败", "error", err)
		return nil, fmt.Errorf("获取预测模型指标失败")
	}
	return metrics, nil
}

// GetPredictionInsights 获取预测驱动的市场洞察
func GetPredictionInsights() ([]model.MarketInsight, error) {
	var insights []model.MarketInsight

	// 全局指标洞察
	globalMetrics := []struct {
		metric      string
		label       string
		unit        string
		isRatio     bool
	}{
		{"game_count", "年度游戏发布数量", "款", false},
		{"avg_price", "平均游戏价格", "$", false},
		{"free_ratio", "免费游戏占比", "%", true},
		{"avg_recommendations", "平均推荐数", "", false},
	}

	for _, m := range globalMetrics {
		// 获取最新历史值
		type histVal struct {
			PredictYear    int
			PredictedValue float64
		}
		var current histVal
		err := SteamDB.Table("trend_prediction_results").
			Select("predict_year, predicted_value").
			Where("model_name = 'LinearRegression' AND target_metric = ? AND genre IS NULL AND is_history = 1", m.metric).
			Order("predict_year DESC").
			Limit(1).
			Scan(&current).Error
		if err != nil || current.PredictYear == 0 {
			continue
		}

		// 获取预测值（最近的预测年份）
		var predicted histVal
		err = SteamDB.Table("trend_prediction_results").
			Select("predict_year, predicted_value").
			Where("model_name = 'LinearRegression' AND target_metric = ? AND genre IS NULL AND is_history = 0", m.metric).
			Order("predict_year ASC").
			Limit(1).
			Scan(&predicted).Error
		if err != nil || predicted.PredictYear == 0 {
			continue
		}

		changePct := 0.0
		if current.PredictedValue != 0 {
			changePct = (predicted.PredictedValue - current.PredictedValue) / math.Abs(current.PredictedValue) * 100
		}

		trend := "stable"
		if changePct > 2 {
			trend = "up"
		} else if changePct < -2 {
			trend = "down"
		}

		desc := fmt.Sprintf("%s预计%d年将%s至 %.2f %s（较%d年%s%.1f%%）",
			m.label, predicted.PredictYear,
			map[string]string{"up": "上升", "down": "下降", "stable": "保持"}[trend],
			predicted.PredictedValue, m.unit,
			current.PredictYear,
			map[string]string{"up": "增长", "down": "下降", "stable": "变化"}[trend],
			math.Abs(changePct))

		insights = append(insights, model.MarketInsight{
			Metric:       m.metric,
			Genre:        "",
			Description:  desc,
			Trend:        trend,
			Confidence:   95.0,
			CurrentVal:   current.PredictedValue,
			PredictedVal: predicted.PredictedValue,
			ChangePct:    changePct,
		})
	}

	// 类型级别洞察
	type genreInsight struct {
		Genre        string
		CurrentVal   float64
		PredictedVal float64
		CurrentYear  int
		PredictYear  int
	}
	var genreInsights []genreInsight

	// 最新历史值
	rows := []struct {
		Genre        string
		PredictedValue float64
		PredictYear    int
	}{}
	SteamDB.Table("trend_prediction_results").
		Select("genre, predicted_value, predict_year").
		Where("model_name = 'LinearRegression' AND target_metric = 'genre_game_count' AND is_history = 1").
		Order("genre, predict_year DESC").
		Scan(&rows)

	currentMap := map[string]struct{ val float64; year int }{}
	for _, r := range rows {
		if _, ok := currentMap[r.Genre]; !ok {
			currentMap[r.Genre] = struct{ val float64; year int }{r.PredictedValue, r.PredictYear}
		}
	}

	// 预测值
	predRows := []struct {
		Genre        string
		PredictedValue float64
		PredictYear    int
	}{}
	SteamDB.Table("trend_prediction_results").
		Select("genre, predicted_value, predict_year").
		Where("model_name = 'LinearRegression' AND target_metric = 'genre_game_count' AND is_history = 0").
		Order("genre, predict_year ASC").
		Scan(&predRows)

	predictMap := map[string]struct{ val float64; year int }{}
	for _, r := range predRows {
		if _, ok := predictMap[r.Genre]; !ok {
			predictMap[r.Genre] = struct{ val float64; year int }{r.PredictedValue, r.PredictYear}
		}
	}

	for genre, curr := range currentMap {
		pred, ok := predictMap[genre]
		if !ok {
			continue
		}
		changePct := 0.0
		if curr.val != 0 {
			changePct = (pred.val - curr.val) / math.Abs(curr.val) * 100
		}
		trend := "stable"
		if changePct > 2 {
			trend = "up"
		} else if changePct < -2 {
			trend = "down"
		}
		desc := fmt.Sprintf("「%s」类型预计%d年发布量将%s至 %.0f 款（较%d年%s%.1f%%）",
			genre, pred.year,
			map[string]string{"up": "增长", "down": "减少", "stable": "保持"}[trend],
			pred.val, curr.year,
			map[string]string{"up": "增长", "down": "下降", "stable": "变化"}[trend],
			math.Abs(changePct))

		insights = append(insights, model.MarketInsight{
			Metric:       "genre_game_count",
			Genre:        genre,
			Description:  desc,
			Trend:        trend,
			Confidence:   95.0,
			CurrentVal:   curr.val,
			PredictedVal: pred.val,
			ChangePct:    changePct,
		})

		genreInsights = append(genreInsights, genreInsight{
			Genre: genre, CurrentVal: curr.val, PredictedVal: pred.val,
			CurrentYear: curr.year, PredictYear: pred.year,
		})
	}

	return insights, nil
}
