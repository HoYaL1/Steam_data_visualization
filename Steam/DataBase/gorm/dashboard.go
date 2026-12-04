package DataBase

import (
	"Steam/DataBase/model"
	"fmt"
	"log/slog"
	"strings"
)

// GetTop10Games 获取推荐数Top10的游戏
func GetTop10Games() ([]model.TopGame, error) {
	var games []model.TopGame
	err := SteamDB.Table("steam_games").
		Select("id, appid, name, price, is_free, recommendations, release_year").
		Where("recommendations > 0").
		Order("recommendations DESC").
		Limit(10).
		Scan(&games).Error

	if err != nil {
		slog.Error("获取Top10游戏失败", "error", err)
		return nil, fmt.Errorf("获取Top10游戏失败")
	}

	// 补算 is_free 和生成封面URL
	for i := range games {
		if games[i].IsFree == 0 && games[i].Price == 0 {
			games[i].IsFree = 1
		}
		games[i].CoverURL = fmt.Sprintf("https://cdn.akamai.steamstatic.com/steam/apps/%d/header.jpg", games[i].AppID)
	}

	return games, nil
}

// GetAnnualTrends 获取年度市场趋势数据
func GetAnnualTrends() ([]model.AnnualTrend, error) {
	var trends []model.AnnualTrend //游戏发布年度趋势图

	// 尝试从聚合表读取
	err := SteamDB.Table("steam_annual_stats").
		Select(`stat_year as release_year, total_games, free_games, paid_games,
			free_ratio, avg_price, avg_recommendations`).
		Order("stat_year ASC").
		Scan(&trends).Error

	if err == nil && len(trends) > 0 {
		return trends, nil
	}

	// 聚合表为空，从steam_games原始数据聚合
	slog.Info("年度统计聚合表无数据，从原始数据聚合")
	err = SteamDB.Table("steam_games").
		Select(`release_year,
			COUNT(*) as total_games,
			SUM(CASE WHEN price=0 THEN 1 ELSE 0 END) as free_games,
			SUM(CASE WHEN price>0 THEN 1 ELSE 0 END) as paid_games,
			ROUND(SUM(CASE WHEN price=0 THEN 1 ELSE 0 END)*100.0/COUNT(*), 2) as free_ratio,
			ROUND(AVG(CASE WHEN price>0 THEN price ELSE NULL END), 2) as avg_price,
			ROUND(AVG(recommendations), 2) as avg_recommendations`).
		Where("release_year BETWEEN 2021 AND 2025").
		Group("release_year").
		Order("release_year ASC").
		Scan(&trends).Error

	if err != nil {
		slog.Error("获取年度趋势失败", "error", err)
		return nil, fmt.Errorf("获取年度趋势失败")
	}

	return trends, nil
}

// GetMarketClusters 获取游戏市场聚类分析数据
func GetMarketClusters() ([]model.MarketCluster, error) {
	var clusters []model.MarketCluster
	err := SteamDB.Table("game_market_cluster_analysis").
		Select("cluster_id, cluster_name, avg_price, avg_recommendations, avg_release_year, free_ratio").
		Order("cluster_id ASC").
		Scan(&clusters).Error

	if err != nil {
		slog.Error("获取市场聚类数据失败", "error", err)
		return nil, fmt.Errorf("获取市场聚类数据失败")
	}

	return clusters, nil
}

// GetMonthlyStats 获取月度发布统计
func GetMonthlyStats() ([]model.MonthlyStats, error) {
	var stats []model.MonthlyStats
	err := SteamDB.Table("steam_games").
		Select("release_year as year, release_month as month, COUNT(*) as count").
		Where("release_year BETWEEN 2021 AND 2025 AND release_month IS NOT NULL AND release_month > 0").
		Group("release_year, release_month").
		Order("release_year, release_month").
		Scan(&stats).Error

	if err != nil {
		slog.Error("获取月度统计失败", "error", err)
		return nil, fmt.Errorf("获取月度统计失败")
	}

	return stats, nil
}

// GetClusterScatter 获取聚类散点图数据（采样）
func GetClusterScatter() ([]model.ClusterScatterPoint, error) {
	var points []model.ClusterScatterPoint
	err := SteamDB.Table("game_cluster_coords").
		Select("appid, cluster_id, coord_x, coord_y").
		Order("RAND()").
		Limit(5000).
		Scan(&points).Error

	if err != nil {
		slog.Error("获取聚类散点数据失败", "error", err)
		return nil, fmt.Errorf("获取聚类散点数据失败")
	}

	return points, nil
}

// GetGenreAnnualTrends 获取类型年度趋势数据
func GetGenreAnnualTrends() ([]model.GenreAnnualTrend, error) {
	var trends []model.GenreAnnualTrend

	// 先取Top10类型
	var topGenres []string
	err := SteamDB.Table("steam_game_genres gg").
		Select("g.name").
		Joins("JOIN steam_genres g ON gg.genre_id = g.id").
		Group("g.name").
		Order("COUNT(*) DESC").
		Limit(10).
		Scan(&topGenres).Error

	if err != nil || len(topGenres) == 0 {
		slog.Error("获取Top类型失败", "error", err)
		return nil, fmt.Errorf("获取类型年度趋势失败")
	}

	err = SteamDB.Table("steam_game_genres gg").
		Select("g.name as genre, sg.release_year as year, COUNT(*) as game_count, "+
			"ROUND(AVG(CASE WHEN sg.price > 0 THEN sg.price ELSE NULL END), 2) as avg_price, "+
			"ROUND(AVG(sg.recommendations), 2) as avg_recommendations").
		Joins("JOIN steam_genres g ON gg.genre_id = g.id").
		Joins("JOIN steam_games sg ON gg.game_id = sg.id").
		Where("sg.release_year BETWEEN 2021 AND 2025").
		Where("g.name IN ?", topGenres).
		Group("g.name, sg.release_year").
		Order("g.name, sg.release_year").
		Scan(&trends).Error

	if err != nil {
		slog.Error("获取类型年度趋势失败", "error", err)
		return nil, fmt.Errorf("获取类型年度趋势失败")
	}

	return trends, nil
}

// GetGenreAggregateStats 获取类型聚合统计（Top 10）
func GetGenreAggregateStats() ([]model.GenreAggregateStats, error) {
	var stats []model.GenreAggregateStats
	err := SteamDB.Table("steam_game_genres gg").
		Select("g.name as genre, COUNT(*) as game_count, " +
			"ROUND(AVG(CASE WHEN sg.price > 0 THEN sg.price ELSE NULL END), 2) as avg_price, " +
			"ROUND(AVG(sg.recommendations), 2) as avg_recommendations").
		Joins("JOIN steam_genres g ON gg.genre_id = g.id").
		Joins("JOIN steam_games sg ON gg.game_id = sg.id").
		Group("g.name").
		Order("game_count DESC").
		Limit(10).
		Scan(&stats).Error

	if err != nil {
		slog.Error("获取类型聚合统计失败", "error", err)
		return nil, fmt.Errorf("获取类型聚合统计失败")
	}

	return stats, nil
}

// GetGenreCombinations 获取类型组合关联数据（仅限Top 10类型之间的组合）
func GetGenreCombinations() ([]model.GenreCombination, error) {
	// 先获取Top 10类型名称
	var topGenres []string
	err := SteamDB.Table("steam_game_genres gg").
		Select("g.name").
		Joins("JOIN steam_genres g ON gg.genre_id = g.id").
		Group("g.name").
		Order("COUNT(*) DESC").
		Limit(10).
		Scan(&topGenres).Error

	if err != nil || len(topGenres) == 0 {
		slog.Error("获取Top类型失败", "error", err)
		return nil, fmt.Errorf("获取类型组合数据失败")
	}

	var combos []model.GenreCombination
	err = SteamDB.Raw(`
		SELECT g1.name as source, g2.name as target, COUNT(*) as value
		FROM steam_game_genres gg1
		JOIN steam_game_genres gg2 ON gg1.game_id = gg2.game_id AND gg1.genre_id < gg2.genre_id
		JOIN steam_genres g1 ON gg1.genre_id = g1.id
		JOIN steam_genres g2 ON gg2.genre_id = g2.id
		WHERE g1.name IN ? AND g2.name IN ?
		GROUP BY g1.name, g2.name
		HAVING COUNT(*) > 100
		ORDER BY value DESC
		LIMIT 30
	`, topGenres, topGenres).Scan(&combos).Error

	if err != nil {
		slog.Error("获取类型组合数据失败", "error", err)
		return nil, fmt.Errorf("获取类型组合数据失败")
	}

	return combos, nil
}

// GetGenreOverview 获取游戏类型总体分布（Top 10）
func GetGenreOverview() ([]model.GenreStat, error) {
	var genres []model.GenreStat

	// 尝试从聚合表读取
	err := SteamDB.Table("game_genre_stats"). //这段代码不会执行 因为表是空的
							Select("genre, genre_count").
							Order("genre_count DESC").
							Limit(10).
							Scan(&genres).Error

	if err == nil && len(genres) > 0 {
		return genres, nil
	}

	// 聚合表为空，从关联表聚合
	slog.Info("类型统计聚合表无数据，从关联表聚合")
	err = SteamDB.Table("steam_game_genres gg").
		Select("g.name as genre, COUNT(*) as genre_count").
		Joins("JOIN steam_genres g ON gg.genre_id = g.id").
		Group("g.name").
		Order("genre_count DESC").
		Limit(10).
		Scan(&genres).Error

	if err != nil {
		slog.Error("获取类型分布失败", "error", err)
		return nil, fmt.Errorf("获取类型分布失败")
	}

	return genres, nil
}

// GetGenreClusters 获取游戏类型聚类分析数据
func GetGenreClusters() ([]model.GenreCluster, error) {
	var clusters []model.GenreCluster
	err := SteamDB.Table("game_genre_cluster_analysis").
		Select("cluster_id, cluster_name, top1_genre, top1_ratio, top2_genre, top2_ratio, top3_genre, top3_ratio, other_ratio, representative_game, img_path").
		Order("cluster_id ASC").
		Scan(&clusters).Error

	if err != nil {
		slog.Error("获取类型聚类数据失败", "error", err)
		return nil, fmt.Errorf("获取类型聚类数据失败")
	}

	for i := range clusters {
		if len(clusters[i].ImgPath) > 0 {
			clusters[i].ImgPath = "/static" + strings.TrimPrefix(clusters[i].ImgPath, "/Views")
		}
	}

	return clusters, nil
}
