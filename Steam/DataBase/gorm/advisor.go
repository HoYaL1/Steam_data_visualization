package DataBase

import (
	"Steam/DataBase/model"
	"fmt"
	"log/slog"
	"math"
	"sort"
	"strings"
)

// ============================================================
// K-Means聚类模型参数（从Python cluster_analysis.py导出）
// 特征: [price, log_recommendations, release_year, is_free]
// 标准化后训练, 聚类数K=4
// ============================================================

// Scaler参数 (StandardScaler: mean, scale)
var scalerMean = [4]float64{8.79, 2.90, 2023.06, 0.40}
var scalerScale = [4]float64{12.78, 1.87, 1.42, 0.49}

// K-Means聚类中心 (标准化后)
var clusterCenters = [4][4]float64{
	{-0.02, -1.36, -0.68, -0.82}, // 0: 平价独立游戏
	{-0.01, -1.40, 1.05, -0.82},  // 1: 新锐潜力游戏
	{-0.69, -1.53, 0.37, 1.24},   // 2: 完全免费游戏
	{1.69, 3.01, 0.13, -0.57},    // 3: 3A级现象级大作
}

var clusterNames = [4]string{"平价独立游戏", "新锐潜力游戏", "完全免费游戏", "3A级现象级大作"}

// 标准化
func standardize(features [4]float64) [4]float64 {
	var result [4]float64
	for i := 0; i < 4; i++ {
		result[i] = (features[i] - scalerMean[i]) / scalerScale[i]
	}
	return result
}

// 欧氏距离
func euclideanDist(a, b [4]float64) float64 {
	var sum float64
	for i := 0; i < 4; i++ {
		d := a[i] - b[i]
		sum += d * d
	}
	return math.Sqrt(sum)
}

// 分配到最近聚类
func assignCluster(features [4]float64) (int, float64) {
	normalized := standardize(features)
	minDist := math.MaxFloat64
	bestCluster := 0
	for i, center := range clusterCenters {
		dist := euclideanDist(normalized, center)
		if dist < minDist {
			minDist = dist
			bestCluster = i
		}
	}
	return bestCluster, minDist
}

// ============================================================
// 核心: 执行AI顾问7维度分析
// ============================================================

func AnalyzeGamePlan(req model.AdvisorRequest) (*model.AdvisorReport, error) {
	report := &model.AdvisorReport{
		PrimaryGenre: req.PrimaryGenre,
		SubGenres:    req.SubGenres,
		TargetPrice:  req.TargetPrice,
		IsFree:       req.IsFree,
		PlanYear:     req.PlanYear,
		PlanMonth:    req.PlanMonth,
		DevScale:     req.DevScale,
	}

	// 维度1: 成功概率评估
	if err := analyzeSuccess(req, report); err != nil {
		slog.Error("成功概率分析失败", "error", err)
	}

	// 维度2: 定价策略建议
	if err := analyzePricing(req, report); err != nil {
		slog.Error("定价策略分析失败", "error", err)
	}

	// 维度3: 类型组合推荐
	if err := analyzeGenreCombo(req, report); err != nil {
		slog.Error("类型组合分析失败", "error", err)
	}

	// 维度4: 发布时机建议
	if err := analyzeTiming(req, report); err != nil {
		slog.Error("发布时机分析失败", "error", err)
	}

	// 维度5: 竞品格局分析
	if err := analyzeCompetitors(req, report); err != nil {
		slog.Error("竞品分析失败", "error", err)
	}

	// 维度6: 风险评估
	if err := analyzeRisk(req, report); err != nil {
		slog.Error("风险评估失败", "error", err)
	}

	// 维度7: ROI预测
	if err := analyzeROI(req, report); err != nil {
		slog.Error("ROI预测失败", "error", err)
	}

	// 综合建议
	generateSummary(report)

	return report, nil
}

// ============================================================
// 维度1: 成功概率评估
// ============================================================
func analyzeSuccess(req model.AdvisorRequest, report *model.AdvisorReport) error {
	// 构建特征向量并分配聚类
	logRec := math.Log1p(0) // 新游戏推荐数未知，用0
	features := [4]float64{req.TargetPrice, logRec, float64(req.PlanYear), float64(req.IsFree)}
	clusterID, _ := assignCluster(features)

	report.MatchedCluster = clusterNames[clusterID]

	// 查询同类型的游戏统计（不依赖game_cluster_label表）
	type genreStats struct {
		TotalGames  int
		AboveMedian int
		MedianRec   float64
		AvgRec      float64
	}
	var gs genreStats

	// 获取同类型游戏的统计信息
	err := SteamDB.Raw(`
		SELECT COUNT(*) as total_games,
		       AVG(sg.recommendations) as avg_rec
		FROM steam_game_genres sgg
		JOIN steam_genres g ON sgg.genre_id = g.id
		JOIN steam_games sg ON sgg.game_id = sg.id
		WHERE g.name = ?
	`, req.PrimaryGenre).Scan(&gs).Error

	if err != nil || gs.TotalGames == 0 {
		// 降级: 仅用聚类画像
		report.SuccessScore = 50.0
		report.SuccessLevel = "中"
		report.SuccessDetail = fmt.Sprintf("您的游戏规划属于「%s」市场聚类，该聚类内%s类型数据不足，无法精确评估。建议参考聚类整体表现。", report.MatchedCluster, req.PrimaryGenre)
		return nil
	}

	// 计算中位数
	var medianRec float64
	SteamDB.Raw(`
		SELECT sg.recommendations as median_rec
		FROM steam_game_genres sgg
		JOIN steam_genres g ON sgg.genre_id = g.id
		JOIN steam_games sg ON sgg.game_id = sg.id
		WHERE g.name = ?
		ORDER BY sg.recommendations
		LIMIT 1 OFFSET ?
	`, req.PrimaryGenre, gs.TotalGames/2).Scan(&medianRec)

	// 计算超过中位数的比例
	SteamDB.Raw(`
		SELECT COUNT(*) as above_median
		FROM steam_game_genres sgg
		JOIN steam_genres g ON sgg.genre_id = g.id
		JOIN steam_games sg ON sgg.game_id = sg.id
		WHERE g.name = ? AND sg.recommendations > ?
	`, req.PrimaryGenre, medianRec).Scan(&gs.AboveMedian)

	baseProb := float64(gs.AboveMedian) / float64(gs.TotalGames) * 100

	// 修正因子
	typeMatch := 0.6 // 主类型匹配基础分
	if req.SubGenres != "" {
		typeMatch += 0.15 // 有副类型加分
	}

	priceReasonableness := 0.7
	if req.IsFree == 0 && req.TargetPrice > 0 {
		// 查询同类型中位价（比均价更稳定，不受AAA极端价格影响）
		type priceInfo struct {
			AvgPrice    float64
			MedianPrice float64
		}
		var pi priceInfo
		SteamDB.Raw(`
			SELECT AVG(sg.price) as avg_price
			FROM steam_game_genres sgg
			JOIN steam_genres g ON sgg.genre_id = g.id
			JOIN steam_games sg ON sgg.game_id = sg.id
			WHERE g.name = ? AND sg.is_free = 0 AND sg.price > 0
		`, req.PrimaryGenre).Scan(&pi.AvgPrice)
		SteamDB.Raw(`
			SELECT sg.price as median_price
			FROM steam_game_genres sgg
			JOIN steam_genres g ON sgg.genre_id = g.id
			JOIN steam_games sg ON sgg.game_id = sg.id
			WHERE g.name = ? AND sg.is_free = 0 AND sg.price > 0
			ORDER BY sg.price
			LIMIT 1 OFFSET (
				SELECT FLOOR(COUNT(*)/2) FROM steam_game_genres sgg2
				JOIN steam_genres g2 ON sgg2.genre_id = g2.id
				JOIN steam_games sg2 ON sgg2.game_id = sg2.id
				WHERE g2.name = ? AND sg2.is_free = 0 AND sg2.price > 0
			)
		`, req.PrimaryGenre, req.PrimaryGenre).Scan(&pi.MedianPrice)

		// 使用中位价作为基准（更稳定），开发规模修正
		refPrice := pi.MedianPrice
		if refPrice == 0 {
			refPrice = pi.AvgPrice
		}
		// 根据开发规模调整参考价格: indie用中位价的60%, small用80%
		if req.DevScale == "indie" && refPrice > 0 {
			refPrice = refPrice * 0.6
		} else if req.DevScale == "small" && refPrice > 0 {
			refPrice = refPrice * 0.8
		}

		if refPrice > 0 {
			deviation := math.Abs(req.TargetPrice-refPrice) / refPrice
			if deviation < 0.5 {
				priceReasonableness = 1.0
			} else if deviation < 1.0 {
				priceReasonableness = 0.8
			} else if deviation < 1.5 {
				priceReasonableness = 0.6
			} else {
				priceReasonableness = 0.4
			}
		}
	} else if req.IsFree == 1 {
		priceReasonableness = 0.8 // 免费游戏有天然流量优势
	}

	// 综合评分: 使用加权而非纯乘法避免过度惩罚
	typeWeight := 0.4
	priceWeight := 0.3
	clusterWeight := 0.3
	clusterScore := baseProb // 聚类内概率作为基础
	score := clusterScore*clusterWeight + (typeMatch*100)*typeWeight + (priceReasonableness*100)*priceWeight
	// 限制范围
	score = math.Max(10, math.Min(95, score))

	report.SuccessScore = math.Round(score*100) / 100

	if score >= 65 {
		report.SuccessLevel = "高"
	} else if score >= 40 {
		report.SuccessLevel = "中"
	} else {
		report.SuccessLevel = "低"
	}

	report.SuccessDetail = fmt.Sprintf(
		"您的游戏规划属于「%s」市场聚类，与%s类型历史数据匹配。该聚类内共有%d款同类型游戏，平均推荐数为%.0f，中位推荐数为%.0f。综合定价合理性和类型匹配度，成功概率评估为%.0f%%。",
		report.MatchedCluster, req.PrimaryGenre, gs.TotalGames, gs.AvgRec, medianRec, score,
	)

	return nil
}

// ============================================================
// 维度2: 定价策略建议
// ============================================================
func analyzePricing(req model.AdvisorRequest, report *model.AdvisorReport) error {
	if req.IsFree == 1 {
		report.PriceAdvice = model.PriceAdvice{
			RecommendedMin: 0,
			RecommendedMax: 0,
			OptimalPrice:   0,
			Detail:         "您选择了免费模式，建议通过内购、DLC或广告变现。免费游戏具有天然的流量获取优势，但需注意免费赛道的竞争同样激烈。",
		}
		return nil
	}

	// 同类型价格分桶统计
	type bucketStat struct {
		PriceBucket string
		AvgRec      float64
		GameCount   int
	}
	var buckets []bucketStat
	err := SteamDB.Raw(`
		SELECT
			CASE
				WHEN sg.price BETWEEN 0.01 AND 4.99 THEN '$0-5'
				WHEN sg.price BETWEEN 5 AND 9.99 THEN '$5-10'
				WHEN sg.price BETWEEN 10 AND 14.99 THEN '$10-15'
				WHEN sg.price BETWEEN 15 AND 19.99 THEN '$15-20'
				WHEN sg.price BETWEEN 20 AND 29.99 THEN '$20-30'
				WHEN sg.price BETWEEN 30 AND 49.99 THEN '$30-50'
				ELSE '$50+'
			END as price_bucket,
			ROUND(AVG(sg.recommendations), 0) as avg_rec,
			COUNT(*) as game_count
		FROM steam_game_genres sgg
		JOIN steam_genres g ON sgg.genre_id = g.id
		JOIN steam_games sg ON sgg.game_id = sg.id
		WHERE g.name = ? AND sg.is_free = 0 AND sg.price > 0
		GROUP BY price_bucket
		ORDER BY FIELD(price_bucket, '$0-5', '$5-10', '$10-15', '$15-20', '$20-30', '$30-50', '$50+')
	`, req.PrimaryGenre).Scan(&buckets).Error

	if err != nil {
		return err
	}

	// 同类型均价和中位价
	type priceStats struct {
		AvgPrice    float64
		MedianPrice float64
	}
	var ps priceStats
	SteamDB.Raw(`
		SELECT ROUND(AVG(sg.price), 2) as avg_price
		FROM steam_game_genres sgg
		JOIN steam_genres g ON sgg.genre_id = g.id
		JOIN steam_games sg ON sgg.game_id = sg.id
		WHERE g.name = ? AND sg.is_free = 0 AND sg.price > 0
	`, req.PrimaryGenre).Scan(&ps)

	// 获取中位价
	SteamDB.Raw(`
		SELECT sg.price as median_price
		FROM steam_game_genres sgg
		JOIN steam_genres g ON sgg.genre_id = g.id
		JOIN steam_games sg ON sgg.game_id = sg.id
		WHERE g.name = ? AND sg.is_free = 0 AND sg.price > 0
		ORDER BY sg.price
		LIMIT 1 OFFSET (
			SELECT FLOOR(COUNT(*)/2) FROM steam_game_genres sgg2
			JOIN steam_genres g2 ON sgg2.genre_id = g2.id
			JOIN steam_games sg2 ON sgg2.game_id = sg2.id
			WHERE g2.name = ? AND sg2.is_free = 0 AND sg2.price > 0
		)
	`, req.PrimaryGenre, req.PrimaryGenre).Scan(&ps.MedianPrice)

	// 找推荐数峰值对应的价格桶
	var optimalBucket string
	var maxRec float64
	for _, b := range buckets {
		if b.AvgRec > maxRec && b.GameCount >= 5 {
			maxRec = b.AvgRec
			optimalBucket = b.PriceBucket
		}
	}

	// 根据最优桶推算推荐定价区间
	recMin, recMax, optimalPrice := 0.0, 0.0, 0.0
	switch optimalBucket {
	case "$0-5":
		recMin, recMax, optimalPrice = 2.99, 4.99, 3.99
	case "$5-10":
		recMin, recMax, optimalPrice = 5.99, 9.99, 7.99
	case "$10-15":
		recMin, recMax, optimalPrice = 9.99, 14.99, 12.99
	case "$15-20":
		recMin, recMax, optimalPrice = 14.99, 19.99, 17.99
	case "$20-30":
		recMin, recMax, optimalPrice = 19.99, 29.99, 24.99
	case "$30-50":
		recMin, recMax, optimalPrice = 29.99, 39.99, 34.99
	case "$50+":
		recMin, recMax, optimalPrice = 39.99, 59.99, 49.99
	default:
		recMin, recMax, optimalPrice = 5.99, 14.99, 9.99
	}

	// 构建热力图数据
	var heatmap []model.PriceHeatmapItem
	for _, b := range buckets {
		heatmap = append(heatmap, model.PriceHeatmapItem{
			PriceBucket: b.PriceBucket,
			AvgRec:      math.Round(b.AvgRec),
			GameCount:   b.GameCount,
		})
	}

	// 定价建议文案
	var detail string
	if req.TargetPrice > 0 {
		if req.TargetPrice >= recMin && req.TargetPrice <= recMax {
			detail = fmt.Sprintf("您设定的价格$%.2f处于推荐区间[$%.2f-$%.2f]内，定价合理。%s类型游戏平均价格$%.2f，中位价格$%.2f。最优定价区间对应的平均推荐数最高(%.0f)，说明该价位市场接受度最佳。",
				req.TargetPrice, recMin, recMax, req.PrimaryGenre, ps.AvgPrice, ps.MedianPrice, maxRec)
		} else if req.TargetPrice < recMin {
			detail = fmt.Sprintf("您设定的价格$%.2f低于推荐区间[$%.2f-$%.2f]，可能影响利润空间但有利于获取用户量。%s类型游戏平均价格$%.2f。",
				req.TargetPrice, recMin, recMax, req.PrimaryGenre, ps.AvgPrice)
		} else {
			detail = fmt.Sprintf("您设定的价格$%.2f高于推荐区间[$%.2f-$%.2f]，需确保游戏品质支撑该定价。%s类型游戏平均价格$%.2f，高价游戏需更强的口碑和营销。",
				req.TargetPrice, recMin, recMax, req.PrimaryGenre, ps.AvgPrice)
		}
	} else {
		detail = fmt.Sprintf("基于%s类型的历史数据分析，推荐定价区间为$%.2f-$%.2f，最优定价点$%.2f。该类型平均价格$%.2f，中位价格$%.2f。",
			req.PrimaryGenre, recMin, recMax, optimalPrice, ps.AvgPrice, ps.MedianPrice)
	}

	report.PriceAdvice = model.PriceAdvice{
		RecommendedMin:  recMin,
		RecommendedMax:  recMax,
		OptimalPrice:    optimalPrice,
		SameGenreAvg:    ps.AvgPrice,
		SameGenreMedian: ps.MedianPrice,
		PriceHeatmap:    heatmap,
		Detail:          detail,
	}

	return nil
}

// ============================================================
// 维度3: 类型组合推荐
// ============================================================
func analyzeGenreCombo(req model.AdvisorRequest, report *model.AdvisorReport) error {
	type comboRow struct {
		GenreA      string
		GenreB      string
		ComboCount  int
		AvgRec      float64
		RecentCount int
	}

	var combos []comboRow
	err := SteamDB.Raw(`
		SELECT g1.name as genre_a, g2.name as genre_b,
		       COUNT(*) as combo_count,
		       ROUND(AVG(sg.recommendations), 0) as avg_rec,
		       SUM(CASE WHEN sg.release_year >= 2024 THEN 1 ELSE 0 END) as recent_count
		FROM steam_game_genres sgg1
		JOIN steam_game_genres sgg2 ON sgg1.game_id = sgg2.game_id AND sgg1.genre_id < sgg2.genre_id
		JOIN steam_genres g1 ON sgg1.genre_id = g1.id
		JOIN steam_genres g2 ON sgg2.genre_id = g2.id
		JOIN steam_games sg ON sgg1.game_id = sg.id
		WHERE g1.name = ? OR g2.name = ?
		GROUP BY genre_a, genre_b
		HAVING combo_count >= 10
		ORDER BY avg_rec DESC
		LIMIT 30
	`, req.PrimaryGenre, req.PrimaryGenre).Scan(&combos).Error

	if err != nil {
		return err
	}

	// 计算饱和度
	var allCombos []model.GenreComboItem
	var blueOceans []model.GenreComboItem
	var redOceans []model.GenreComboItem

	// 先计算近2年该类型组合的平均年发布量
	avgAnnual := 0.0
	if len(combos) > 0 {
		totalRecent := 0
		for _, c := range combos {
			totalRecent += c.RecentCount
		}
		avgAnnual = float64(totalRecent) / float64(len(combos))
	}

	for _, c := range combos {
		comboName := c.GenreA + " + " + c.GenreB
		saturation := 0.0
		if avgAnnual > 0 {
			saturation = float64(c.RecentCount) / avgAnnual
		} else if c.ComboCount > 0 {
			saturation = float64(c.RecentCount) / float64(c.ComboCount) * 5 // 估算
		}

		isBlueOcean := saturation < 0.8
		isRedOcean := saturation > 1.8

		item := model.GenreComboItem{
			Combo:       comboName,
			AvgRec:      c.AvgRec,
			GameCount:   c.ComboCount,
			RecentCount: c.RecentCount,
			IsBlueOcean: isBlueOcean,
			Saturation:  math.Round(saturation*100) / 100,
		}

		allCombos = append(allCombos, item)
		if isBlueOcean {
			blueOceans = append(blueOceans, item)
		}
		if isRedOcean {
			redOceans = append(redOceans, item)
		}
	}

	// 按平均推荐数排序取Top5
	sort.Slice(allCombos, func(i, j int) bool {
		return allCombos[i].AvgRec > allCombos[j].AvgRec
	})
	topN := 5
	if len(allCombos) < topN {
		topN = len(allCombos)
	}

	var detail string
	if len(allCombos) > 0 {
		detail = fmt.Sprintf("基于%s类型的组合分析，推荐以下高潜力类型搭配：", req.PrimaryGenre)
		for i := 0; i < topN; i++ {
			detail += fmt.Sprintf("「%s」(平均推荐%d，%d款游戏)", allCombos[i].Combo, int(allCombos[i].AvgRec), allCombos[i].GameCount)
			if i < topN-1 {
				detail += "、"
			}
		}
		detail += "。"
		if len(blueOceans) > 0 {
			detail += fmt.Sprintf("发现%d个蓝海组合值得关注。", len(blueOceans))
		}
		if len(redOceans) > 0 {
			detail += fmt.Sprintf("注意：%d个组合竞争激烈(红海)，需谨慎进入。", len(redOceans))
		}
	} else {
		detail = fmt.Sprintf("%s类型的组合数据不足，建议结合市场聚类画像进行判断。", req.PrimaryGenre)
	}

	report.GenreAdvice = model.GenreAdvice{
		TopCombos: allCombos[:topN],
		BlueOcean: blueOceans,
		RedOcean:  redOceans,
		Detail:    detail,
	}

	return nil
}

// ============================================================
// 维度4: 发布时机建议
// ============================================================
func analyzeTiming(req model.AdvisorRequest, report *model.AdvisorReport) error {
	type monthRow struct {
		Month          int
		GameCount      int
		SameGenreCount int
		AvgRec         float64
	}

	var monthData []monthRow
	err := SteamDB.Raw(`
		SELECT sg.release_month as month,
		       COUNT(*) as game_count,
		       SUM(CASE WHEN sgg.genre_id IS NOT NULL THEN 1 ELSE 0 END) as same_genre_count,
		       ROUND(AVG(CASE WHEN sgg.genre_id IS NOT NULL THEN sg.recommendations ELSE NULL END), 0) as avg_rec
		FROM steam_games sg
		LEFT JOIN steam_game_genres sgg ON sg.id = sgg.game_id
			LEFT JOIN steam_genres g ON sgg.genre_id = g.id AND g.name = ?
		WHERE sg.release_year BETWEEN 2023 AND 2025
			AND sg.release_month IS NOT NULL AND sg.release_month > 0
		GROUP BY sg.release_month
		ORDER BY sg.release_month
	`, req.PrimaryGenre).Scan(&monthData).Error

	if err != nil {
		return err
	}

	// 补全12个月
	monthMap := make(map[int]monthRow)
	for _, m := range monthData {
		monthMap[m.Month] = m
	}

	var allMonths []model.MonthScore
	maxCount := 1
	for i := 1; i <= 12; i++ {
		mr := monthMap[i]
		if mr.GameCount > maxCount {
			maxCount = mr.GameCount
		}
		allMonths = append(allMonths, model.MonthScore{
			Month:          i,
			GameCount:      mr.GameCount,
			SameGenreCount: mr.SameGenreCount,
			AvgRec:         mr.AvgRec,
		})
	}

	// 计算竞争指数和综合得分
	for i := range allMonths {
		// 竞争指数：该月发布量占最大月发布量的比例(0-1)
		allMonths[i].CompetitionIdx = float64(allMonths[i].GameCount) / float64(maxCount)

		// 综合得分：推荐度/(1+竞争度) — 低竞争+高推荐的月份得分高
		recScore := allMonths[i].AvgRec
		if recScore == 0 {
			recScore = 1 // 避免除零
		}
		allMonths[i].Score = math.Round(recScore/(1+allMonths[i].CompetitionIdx)*100) / 100
	}

	// 排序找最佳月份
	sorted := make([]model.MonthScore, len(allMonths))
	copy(sorted, allMonths)
	sort.Slice(sorted, func(i, j int) bool {
		return sorted[i].Score > sorted[j].Score
	})

	bestN := 3
	if len(sorted) < bestN {
		bestN = len(sorted)
	}
	bestMonths := sorted[:bestN]

	// 生成文案
	monthNames := []string{"", "1月", "2月", "3月", "4月", "5月", "6月", "7月", "8月", "9月", "10月", "11月", "12月"}
	var detail string
	detail = fmt.Sprintf("基于近3年%s类型发布数据分析：", req.PrimaryGenre)
	for i, bm := range bestMonths {
		rank := ""
		switch i {
		case 0:
			rank = "🥇最佳"
		case 1:
			rank = "🥈次佳"
		case 2:
			rank = "🥉第三"
		}
		detail += fmt.Sprintf("%s发布窗口为%s（竞争指数%.2f，同类型平均推荐%.0f）；", rank, monthNames[bm.Month], bm.CompetitionIdx, bm.AvgRec)
	}
	if req.PlanMonth > 0 {
		planMonthScore := allMonths[req.PlanMonth-1]
		if planMonthScore.Score >= bestMonths[0].Score*0.8 {
			detail += fmt.Sprintf("您计划的%s发布时机较好。", monthNames[req.PlanMonth])
		} else {
			detail += fmt.Sprintf("您计划的%s发布竞争较激烈，建议考虑%s。", monthNames[req.PlanMonth], monthNames[bestMonths[0].Month])
		}
	}

	report.TimingAdvice = model.TimingAdvice{
		BestMonths: bestMonths,
		AllMonths:  allMonths,
		Detail:     detail,
	}

	return nil
}

// ============================================================
// 维度5: 竞品格局分析
// ============================================================
func analyzeCompetitors(req model.AdvisorRequest, report *model.AdvisorReport) error {
	// 基于同类型查找相似游戏（不依赖game_cluster_label表）
	type simGame struct {
		AppID           int
		Name            string
		Price           float64
		Recommendations int
		ReleaseYear     int
		ClusterID       int
	}

	var games []simGame
	err := SteamDB.Raw(`
		SELECT sg.appid, sg.name, sg.price, sg.recommendations, sg.release_year,
		       0 as cluster_id
		FROM steam_games sg
		JOIN steam_game_genres sgg ON sg.id = sgg.game_id
		JOIN steam_genres g ON sgg.genre_id = g.id
		WHERE g.name = ?
		GROUP BY sg.id
		ORDER BY sg.recommendations DESC
		LIMIT 50
	`, req.PrimaryGenre).Scan(&games).Error

	if err != nil {
		return err
	}

	// 计算距离并排序
	logRec := math.Log1p(0)
	features := [4]float64{req.TargetPrice, logRec, float64(req.PlanYear), float64(req.IsFree)}
	normalizedInput := standardize(features)

	var competitors []model.CompetitorGame
	for _, g := range games {
		gLogRec := math.Log1p(float64(g.Recommendations))
		gFeatures := [4]float64{g.Price, gLogRec, float64(g.ReleaseYear), float64(func() int {
			if g.Price == 0 {
				return 1
			}
			return 0
		}())}
		normalizedGame := standardize(gFeatures)
		dist := euclideanDist(normalizedInput, normalizedGame)

		competitors = append(competitors, model.CompetitorGame{
			AppID:           g.AppID,
			Name:            g.Name,
			Price:           g.Price,
			Recommendations: g.Recommendations,
			ReleaseYear:     g.ReleaseYear,
			ClusterID:       g.ClusterID,
			Distance:        math.Round(dist*1000) / 1000,
		})
	}

	// 按距离排序取Top8
	sort.Slice(competitors, func(i, j int) bool {
		return competitors[i].Distance < competitors[j].Distance
	})
	topN := 8
	if len(competitors) < topN {
		topN = len(competitors)
	}
	topCompetitors := competitors[:topN]

	// 计算市场密度
	marketDensity := 0.0
	totalSameGenre := 0
	SteamDB.Raw(`
		SELECT COUNT(DISTINCT sg.id) as cnt
		FROM steam_game_genres sgg
		JOIN steam_genres g ON sgg.genre_id = g.id
		JOIN steam_games sg ON sgg.game_id = sg.id
		WHERE g.name = ?
	`, req.PrimaryGenre).Scan(&totalSameGenre)

	if totalSameGenre > 0 {
		// 按类型内游戏总数归一化: >5000=拥挤, 2000-5000=适中, <2000=稀缺
		marketDensity = math.Min(1.0, float64(totalSameGenre)/5000.0)
	}

	position := "适中"
	if marketDensity > 0.7 {
		position = "拥挤"
	} else if marketDensity < 0.3 {
		position = "稀缺"
	}

	var detail string
	if len(topCompetitors) > 0 {
		detail = fmt.Sprintf("在%s类型市场中，共找到%d款相关游戏。市场密度评估为「%s」。", req.PrimaryGenre, totalSameGenre, position)
		detail += fmt.Sprintf("最相似的竞品为「%s」(推荐数%d，距离%.3f)", topCompetitors[0].Name, topCompetitors[0].Recommendations, topCompetitors[0].Distance)
		if len(topCompetitors) > 1 {
			detail += fmt.Sprintf("，其次为「%s」(推荐数%d)", topCompetitors[1].Name, topCompetitors[1].Recommendations)
		}
		detail += "。"
	} else {
		detail = fmt.Sprintf("在%s类型市场中暂无充足竞品数据，该类型可能属于新兴市场。", req.PrimaryGenre)
	}

	report.CompetitorAdvice = model.CompetitorAdvice{
		TopCompetitors: topCompetitors,
		MarketDensity:  math.Round(marketDensity*100) / 100,
		MarketPosition: position,
		Detail:         detail,
	}

	return nil
}

// ============================================================
// 维度6: 风险评估
// ============================================================
func analyzeRisk(req model.AdvisorRequest, report *model.AdvisorReport) error {
	var items []model.RiskItem

	// 风险1: 市场饱和度风险
	saturationScore := 0.0
	type growthData struct {
		RecentCount int
		OldCount    int
	}
	var gd growthData
	SteamDB.Raw(`
		SELECT
			SUM(CASE WHEN sg.release_year >= 2024 THEN 1 ELSE 0 END) as recent_count,
			SUM(CASE WHEN sg.release_year < 2024 AND sg.release_year >= 2022 THEN 1 ELSE 0 END) as old_count
		FROM steam_game_genres sgg
		JOIN steam_genres g ON sgg.genre_id = g.id
		JOIN steam_games sg ON sgg.game_id = sg.id
		WHERE g.name = ?
	`, req.PrimaryGenre).Scan(&gd)

	if gd.OldCount > 0 {
		growthRate := float64(gd.RecentCount) / float64(gd.OldCount)
		// 增长率>2倍=高风险, 1-2倍=中风险, <1倍=低风险
		saturationScore = math.Min(100, growthRate*40)
	}
	items = append(items, model.RiskItem{
		Name:        "市场饱和度",
		Score:       math.Round(saturationScore*100) / 100,
		Level:       riskLevel(saturationScore),
		Description: fmt.Sprintf("%s类型近2年发布%d款，之前2年发布%d款", req.PrimaryGenre, gd.RecentCount, gd.OldCount),
	})

	// 风险2: 类型竞争风险
	compScore := 0.0
	if report.CompetitorAdvice.MarketDensity > 0 {
		compScore = report.CompetitorAdvice.MarketDensity * 80
	}
	items = append(items, model.RiskItem{
		Name:        "类型竞争",
		Score:       math.Round(compScore*100) / 100,
		Level:       riskLevel(compScore),
		Description: fmt.Sprintf("市场密度%.0f%%，%s", report.CompetitorAdvice.MarketDensity*100, report.CompetitorAdvice.MarketPosition),
	})

	// 风险3: 定价偏差风险
	priceRisk := 0.0
	if req.IsFree == 0 && req.TargetPrice > 0 && report.PriceAdvice.SameGenreAvg > 0 {
		deviation := math.Abs(req.TargetPrice-report.PriceAdvice.SameGenreAvg) / report.PriceAdvice.SameGenreAvg
		priceRisk = math.Min(100, deviation*100)
	}
	items = append(items, model.RiskItem{
		Name:        "定价偏差",
		Score:       math.Round(priceRisk*100) / 100,
		Level:       riskLevel(priceRisk),
		Description: fmt.Sprintf("设定价格$%.2f，同类型均价$%.2f", req.TargetPrice, report.PriceAdvice.SameGenreAvg),
	})

	// 风险4: 发布时机风险
	timingRisk := 0.0
	if req.PlanMonth > 0 && len(report.TimingAdvice.AllMonths) > 0 {
		monthData := report.TimingAdvice.AllMonths[req.PlanMonth-1]
		timingRisk = monthData.CompetitionIdx * 80
	}
	items = append(items, model.RiskItem{
		Name:  "发布时机",
		Score: math.Round(timingRisk*100) / 100,
		Level: riskLevel(timingRisk),
		Description: func() string {
			if req.PlanMonth > 0 {
				return fmt.Sprintf("计划%d月发布，竞争指数%.2f", req.PlanMonth, report.TimingAdvice.AllMonths[req.PlanMonth-1].CompetitionIdx)
			}
			return "未指定发布月份"
		}(),
	})

	// 风险5: 免费化冲击风险
	freeRisk := 0.0
	type freeData struct {
		FreeRatio       float64
		RecentFreeRatio float64
	}
	var fd freeData
	SteamDB.Raw(`
		SELECT
			ROUND(SUM(CASE WHEN sg.is_free=1 THEN 1 ELSE 0 END)*100.0/COUNT(*), 2) as free_ratio,
			ROUND(SUM(CASE WHEN sg.is_free=1 AND sg.release_year>=2024 THEN 1 ELSE 0 END)*100.0/
				NULLIF(SUM(CASE WHEN sg.release_year>=2024 THEN 1 ELSE 0 END),0), 2) as recent_free_ratio
		FROM steam_game_genres sgg
		JOIN steam_genres g ON sgg.genre_id = g.id
		JOIN steam_games sg ON sgg.game_id = sg.id
		WHERE g.name = ?
	`, req.PrimaryGenre).Scan(&fd)

	if fd.RecentFreeRatio > fd.FreeRatio {
		freeRisk = math.Min(100, (fd.RecentFreeRatio-fd.FreeRatio)*5+fd.RecentFreeRatio)
	} else {
		freeRisk = fd.RecentFreeRatio * 0.5
	}
	items = append(items, model.RiskItem{
		Name:        "免费化冲击",
		Score:       math.Round(freeRisk*100) / 100,
		Level:       riskLevel(freeRisk),
		Description: fmt.Sprintf("该类型免费占比%.1f%%，近期%.1f%%", fd.FreeRatio, fd.RecentFreeRatio),
	})

	// 综合风险
	totalRisk := 0.0
	for _, item := range items {
		totalRisk += item.Score
	}
	totalRisk = totalRisk / float64(len(items))

	report.RiskAdvice = model.RiskAdvice{
		Items:     items,
		TotalRisk: math.Round(totalRisk*100) / 100,
		RiskLevel: riskLevel(totalRisk),
		Detail: fmt.Sprintf("综合风险评分%.1f分（%s风险）。主要风险来自「%s」（%.1f分）。建议重点关注%s类型的市场动态，合理制定发布策略。",
			totalRisk, riskLevel(totalRisk), items[0].Name, items[0].Score, req.PrimaryGenre),
	}

	return nil
}

func riskLevel(score float64) string {
	if score >= 65 {
		return "高"
	} else if score >= 35 {
		return "中"
	}
	return "低"
}

// ============================================================
// 维度7: ROI预测
// ============================================================
func analyzeROI(req model.AdvisorRequest, report *model.AdvisorReport) error {
	// 查询同类型+同免费/付费模式的历史游戏推荐数分布
	type recStats struct {
		TotalGames int
		AvgRec     float64
	}
	var rs recStats

	priceFilter := ""
	if req.IsFree == 0 && req.TargetPrice > 0 {
		priceFilter = fmt.Sprintf(" AND sg.price BETWEEN %.2f AND %.2f", req.TargetPrice*0.5, req.TargetPrice*1.5)
	}

	query := fmt.Sprintf(`
		SELECT COUNT(*) as total_games, ROUND(AVG(sg.recommendations), 0) as avg_rec
		FROM steam_game_genres sgg
		JOIN steam_genres g ON sgg.genre_id = g.id
		JOIN steam_games sg ON sgg.game_id = sg.id
		WHERE g.name = ? AND sg.is_free = %d%s
	`, req.IsFree, priceFilter)

	SteamDB.Raw(query, req.PrimaryGenre).Scan(&rs)

	// 如果价格过滤条件过窄导致结果为空，则放宽条件
	if rs.TotalGames == 0 || rs.AvgRec == 0 {
		broaderQuery := fmt.Sprintf(`
			SELECT COUNT(*) as total_games, ROUND(AVG(sg.recommendations), 0) as avg_rec
			FROM steam_game_genres sgg
			JOIN steam_genres g ON sgg.genre_id = g.id
			JOIN steam_games sg ON sgg.game_id = sg.id
			WHERE g.name = ? AND sg.is_free = %d
		`, req.IsFree)
		SteamDB.Raw(broaderQuery, req.PrimaryGenre).Scan(&rs)
		priceFilter = "" // 重置过滤条件用于后续标准差查询
	}

	// 简化分位数估算：用标准差近似
	type stdData struct {
		StdRec float64
	}
	var sd stdData
	stdQuery := fmt.Sprintf(`
		SELECT ROUND(STDDEV(sg.recommendations), 0) as std_rec
		FROM steam_game_genres sgg
		JOIN steam_genres g ON sgg.genre_id = g.id
		JOIN steam_games sg ON sgg.game_id = sg.id
		WHERE g.name = ? AND sg.is_free = %d%s
	`, req.IsFree, priceFilter)
	SteamDB.Raw(stdQuery, req.PrimaryGenre).Scan(&sd)

	avgRec := rs.AvgRec
	stdRec := sd.StdRec
	if stdRec == 0 {
		stdRec = avgRec * 0.5 // 默认标准差为均值的50%
	}

	// 正态分布近似: P25=μ-0.67σ, P50=μ, P75=μ+0.67σ
	conservativeRec := int64(math.Max(0, avgRec-0.67*stdRec))
	baseRec := int64(math.Max(0, avgRec))
	optimisticRec := int64(avgRec + 0.67*stdRec)

	// 计算用于收入估算的价格
	usePrice := 0.0
	if req.IsFree == 0 {
		if req.TargetPrice > 0 {
			usePrice = req.TargetPrice
		} else if report.PriceAdvice.SameGenreAvg > 0 {
			usePrice = report.PriceAdvice.SameGenreAvg
		} else {
			usePrice = report.PriceAdvice.OptimalPrice
		}
	}

	// Steam平台推荐数到实际购买的转化率（行业经验值约1.5%-3%）
	conversionRate := 0.025

	conservativeRev := float64(conservativeRec) * usePrice * conversionRate
	baseRev := float64(baseRec) * usePrice * conversionRate
	optimisticRev := float64(optimisticRec) * usePrice * conversionRate

	// 预估回本周期（假设开发成本按规模估算）
	devCost := map[string]float64{
		"indie":  10000,
		"small":  50000,
		"medium": 200000,
		"aaa":    5000000,
	}
	cost := devCost[req.DevScale]
	if cost == 0 {
		cost = devCost["indie"]
	}
	paybackMonths := 0
	if baseRev > 0 {
		paybackMonths = int(math.Ceil(cost / baseRev * 12))
		if paybackMonths > 120 {
			paybackMonths = 120
		}
	}

	detail := fmt.Sprintf(
		"基于%s类型%s游戏的历史数据分析：保守估计推荐数%d（P25），基准估计%d（P50），乐观估计%d（P75）。按转化率%.1f%%估算，对应收入区间为$%.0f-$%.0f。%s预计回本周期约%d个月。",
		req.PrimaryGenre, func() string {
			if req.IsFree == 1 {
				return "免费"
			}
			return "付费"
		}(), conservativeRec, baseRec, optimisticRec, conversionRate*100, conservativeRev, optimisticRev,
		func() string {
			if cost > 0 {
				return fmt.Sprintf("假设开发成本$%.0f，", cost)
			}
			return ""
		}(), paybackMonths,
	)

	report.RoiAdvice = model.RoiAdvice{
		ConservativeRec: conservativeRec,
		BaseRec:         baseRec,
		OptimisticRec:   optimisticRec,
		ConservativeRev: math.Round(conservativeRev*100) / 100,
		BaseRev:         math.Round(baseRev*100) / 100,
		OptimisticRev:   math.Round(optimisticRev*100) / 100,
		PaybackMonths:   paybackMonths,
		Detail:          detail,
	}

	return nil
}

// ============================================================
// 综合建议
// ============================================================
func generateSummary(report *model.AdvisorReport) {
	var sb strings.Builder

	sb.WriteString(fmt.Sprintf("【%s类型游戏开发建议摘要】\n\n", report.PrimaryGenre))

	// 成功概率
	sb.WriteString(fmt.Sprintf("1. 成功概率：%.0f%%（%s），属于「%s」市场聚类。\n", report.SuccessScore, report.SuccessLevel, report.MatchedCluster))

	// 定价
	if report.IsFree == 0 {
		sb.WriteString(fmt.Sprintf("2. 定价建议：推荐$%.2f-$%.2f区间，最优定价点$%.2f。", report.PriceAdvice.RecommendedMin, report.PriceAdvice.RecommendedMax, report.PriceAdvice.OptimalPrice))
		if report.TargetPrice > 0 {
			if report.TargetPrice >= report.PriceAdvice.RecommendedMin && report.TargetPrice <= report.PriceAdvice.RecommendedMax {
				sb.WriteString("您的定价处于合理区间。\n")
			} else {
				sb.WriteString("您的定价偏离推荐区间，建议调整。\n")
			}
		} else {
			sb.WriteString("\n")
		}
	} else {
		sb.WriteString("2. 免费模式：关注内购和DLC变现策略。\n")
	}

	// 类型组合
	if len(report.GenreAdvice.TopCombos) > 0 {
		sb.WriteString(fmt.Sprintf("3. 类型搭配：推荐「%s」组合，该组合平均推荐数最高。\n", report.GenreAdvice.TopCombos[0].Combo))
	}

	// 发布时机
	if len(report.TimingAdvice.BestMonths) > 0 {
		monthNames := []string{"", "1月", "2月", "3月", "4月", "5月", "6月", "7月", "8月", "9月", "10月", "11月", "12月"}
		sb.WriteString(fmt.Sprintf("4. 最佳发布窗口：%s，该时段竞争相对较小且同类游戏表现较好。\n", monthNames[report.TimingAdvice.BestMonths[0].Month]))
	}

	// 风险
	sb.WriteString(fmt.Sprintf("5. 风险评估：综合风险%.0f分（%s风险）。\n", report.RiskAdvice.TotalRisk, report.RiskAdvice.RiskLevel))

	// ROI
	sb.WriteString(fmt.Sprintf("6. ROI预估：基准推荐数%d，预估收入$%.0f，回本周期约%d个月。\n", report.RoiAdvice.BaseRec, report.RoiAdvice.BaseRev, report.RoiAdvice.PaybackMonths))

	report.Summary = sb.String()
}

// ============================================================
// 辅助: 获取可选类型列表
// ============================================================
func GetAdvisorGenres() ([]model.AdvisorGenreOption, error) {
	var genres []model.AdvisorGenreOption
	err := SteamDB.Table("steam_genres").
		Select("id, name").
		Order("name ASC").
		Scan(&genres).Error
	if err != nil {
		slog.Error("获取类型列表失败", "error", err)
		return nil, fmt.Errorf("获取类型列表失败")
	}
	return genres, nil
}
