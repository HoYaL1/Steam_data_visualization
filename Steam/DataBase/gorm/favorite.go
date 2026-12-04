package DataBase

import (
	"Steam/DataBase/model"
	"fmt"
	"log/slog"
	"math/rand"
	"strings"
)

// AddFavorite 添加收藏
func AddFavorite(userID int, gameID int64) (*model.UserFavorite, error) {
	// 先检查是否已收藏（双重保障：程序级别 + 数据库唯一索引）
	if IsFavorited(userID, gameID) {
		return nil, fmt.Errorf("已经收藏过该游戏")
	}
	fav := model.UserFavorite{
		UserID: userID,
		GameID: gameID,
	}
	if err := SteamDB.Create(&fav).Error; err != nil {
		// 检查是否重复收藏（唯一键冲突: MySQL error 1062）
		if strings.Contains(err.Error(), "1062") || strings.Contains(err.Error(), "Duplicate entry") {
			return nil, fmt.Errorf("已经收藏过该游戏")
		}
		slog.Error("添加收藏失败", "user_id", userID, "game_id", gameID, "error", err)
		return nil, fmt.Errorf("添加收藏失败")
	}
	return &fav, nil
}

// RemoveFavorite 取消收藏
func RemoveFavorite(userID int, gameID int64) error {
	tx := SteamDB.Where("user_id=? AND game_id=?", userID, gameID).Delete(&model.UserFavorite{})
	if tx.Error != nil {
		slog.Error("取消收藏失败", "user_id", userID, "game_id", gameID, "error", tx.Error)
		return fmt.Errorf("取消收藏失败")
	}
	if tx.RowsAffected == 0 {
		return fmt.Errorf("未找到该收藏记录")
	}
	return nil
}

// RemoveFavoriteByID 按收藏记录ID取消收藏
func RemoveFavoriteByID(userID int, favID int64) error {
	tx := SteamDB.Where("id=? AND user_id=?", favID, userID).Delete(&model.UserFavorite{})
	if tx.Error != nil {
		slog.Error("取消收藏失败", "fav_id", favID, "error", tx.Error)
		return fmt.Errorf("取消收藏失败")
	}
	if tx.RowsAffected == 0 {
		return fmt.Errorf("未找到该收藏记录")
	}
	return nil
}

// IsFavorited 检查用户是否已收藏某游戏
func IsFavorited(userID int, gameID int64) bool {
	var count int64
	SteamDB.Model(&model.UserFavorite{}).Where("user_id=? AND game_id=?", userID, gameID).Count(&count)
	return count > 0
}

// GetFavoriteList 获取用户收藏列表（分页，联表查询游戏信息）
func GetFavoriteList(userID int, page, pageSize int) ([]model.FavoriteGameInfo, int64, error) {
	var total int64
	SteamDB.Model(&model.UserFavorite{}).Where("user_id=?", userID).Count(&total)

	var list []model.FavoriteGameInfo
	offset := (page - 1) * pageSize

	// 尝试联表查询 steam_games
	err := SteamDB.Table("user_favorite f").
		Select(`f.id as fav_id, f.game_id, g.appid, g.name as game_name, g.price,
			g.recommendations, g.release_year, g.is_free, f.created_at`).
		Joins("LEFT JOIN steam_games g ON f.game_id = g.id").
		Where("f.user_id=?", userID).
		Order("f.created_at DESC").
		Offset(offset).
		Limit(pageSize).
		Scan(&list).Error

	if err != nil {
		// 可能 is_free 字段不存在，尝试不含 is_free 的查询
		slog.Warn("联表查询失败，尝试不含is_free字段", "error", err)
		err = SteamDB.Table("user_favorite f").
			Select(`f.id as fav_id, f.game_id, g.appid, g.name as game_name, g.price,
				g.recommendations, g.release_year, 0 as is_free, f.created_at`).
			Joins("LEFT JOIN steam_games g ON f.game_id = g.id").
			Where("f.user_id=?", userID).
			Order("f.created_at DESC").
			Offset(offset).
			Limit(pageSize).
			Scan(&list).Error

		if err != nil {
			// steam_games 表可能尚未创建/导入，降级为仅返回收藏记录
			slog.Warn("联表查询失败，降级查询", "error", err)
			var favs []model.UserFavorite
			err2 := SteamDB.Where("user_id=?", userID).Order("created_at DESC").Offset(offset).Limit(pageSize).Find(&favs).Error
			if err2 != nil {
				slog.Error("获取收藏列表失败", "user_id", userID, "error", err2)
				return nil, 0, fmt.Errorf("获取收藏列表失败")
			}
			list = make([]model.FavoriteGameInfo, len(favs))
			for i, fav := range favs {
				list[i] = model.FavoriteGameInfo{
					FavID:    fav.ID,
					GameID:   fav.GameID,
					GameName: fmt.Sprintf("游戏 #%d (详情待导入)", fav.GameID),
				}
			}
		} else {
			// 根据 price 补算 is_free
			for i := range list {
				if list[i].Price == 0 {
					list[i].IsFree = 1
				}
				genres := getGameGenres(list[i].GameID)
				list[i].Genres = genres
			}
		}
	} else {
		// 为每个收藏游戏查询类型信息
		for i, item := range list {
			genres := getGameGenres(item.GameID)
			list[i].Genres = genres
		}
	}

	return list, total, nil
}

// GetFavoriteStats 获取用户收藏统计画像
func GetFavoriteStats(userID int) (*model.FavoriteStats, error) {
	stats := &model.FavoriteStats{}

	// 查询用户收藏的游戏ID列表
	var favGameIDs []int64
	if err := SteamDB.Model(&model.UserFavorite{}).Where("user_id=?", userID).Pluck("game_id", &favGameIDs).Error; err != nil {
		slog.Error("获取收藏游戏ID失败", "user_id", userID, "error", err)
		return nil, fmt.Errorf("获取收藏统计失败")
	}

	if len(favGameIDs) == 0 {
		stats.TotalCount = 0
		return stats, nil
	}

	// 尝试联表统计
	type baseStats struct {
		TotalCount         int
		FreeCount          int
		AvgPrice           float64
		AvgRecommendations float64
	}
	var bs baseStats
	err := SteamDB.Table("steam_games").
		Select(`COUNT(*) as total_count,
			SUM(CASE WHEN is_free=1 THEN 1 ELSE 0 END) as free_count,
			AVG(price) as avg_price,
			AVG(recommendations) as avg_recommendations`).
		Where("id IN ?", favGameIDs).
		Scan(&bs).Error

	if err != nil {
		// is_free 字段可能不存在，尝试用 price 判断
		slog.Warn("收藏统计联表失败，尝试不含is_free字段", "error", err)
		err = SteamDB.Table("steam_games").
			Select(`COUNT(*) as total_count,
				SUM(CASE WHEN price=0 THEN 1 ELSE 0 END) as free_count,
				AVG(price) as avg_price,
				AVG(recommendations) as avg_recommendations`).
			Where("id IN ?", favGameIDs).
			Scan(&bs).Error
	}

	if err != nil {
		// steam_games 表不存在时降级
		slog.Warn("收藏统计联表失败，降级返回", "error", err)
		stats.TotalCount = len(favGameIDs)
		return stats, nil
	}

	stats.TotalCount = bs.TotalCount
	stats.FreeCount = bs.FreeCount
	stats.AvgPrice = bs.AvgPrice
	stats.AvgRecommendations = bs.AvgRecommendations
	if bs.TotalCount > 0 {
		stats.FreeRatio = float64(bs.FreeCount) / float64(bs.TotalCount) * 100
	}

	// 类型分布统计
	type genreRow struct {
		Genre string
		Count int
	}
	var genreRows []genreRow
	err = SteamDB.Table("steam_game_genres gg").
		Select("g.name as genre, COUNT(*) as count").
		Joins("JOIN steam_genres g ON gg.genre_id = g.id").
		Where("gg.game_id IN ?", favGameIDs).
		Group("g.name").
		Order("count DESC").
		Limit(10).
		Scan(&genreRows).Error
	if err != nil {
		slog.Warn("收藏类型分布统计失败", "error", err)
	} else {
		for _, row := range genreRows {
			stats.GenreDistribution = append(stats.GenreDistribution, model.GenreCountItem{
				Genre: row.Genre,
				Count: row.Count,
			})
		}
	}

	return stats, nil
}

// getGameGenres 获取游戏类型名称（逗号分隔）
func getGameGenres(gameID int64) string {
	var names []string
	SteamDB.Table("steam_game_genres gg").
		Select("g.name").
		Joins("JOIN steam_genres g ON gg.genre_id = g.id").
		Where("gg.game_id=?", gameID).
		Pluck("g.name", &names)

	result := ""
	for i, name := range names {
		if i > 0 {
			result += ", "
		}
		result += name
	}
	return result
}

// recommendCandidate 推荐候选游戏
type recommendCandidate struct {
	ID              int64   `gorm:"column:id"`
	AppID           int     `gorm:"column:appid"`
	Name            string  `gorm:"column:name"`
	Price           float64 `gorm:"column:price"`
	IsFree          int     `gorm:"column:is_free"`
	Recommendations int     `gorm:"column:recommendations"`
	ReleaseYear     int     `gorm:"column:release_year"`
	IsEarlyAccess   int     `gorm:"column:is_early_access"`
}

// userPreference 用户偏好信息（多维度）
type userPreference struct {
	AvgPrice           float64 // 收藏均价
	AvgRecommendations float64 // 收藏平均推荐数
	TopGenre           string  // 最偏好类型
	TopGenre2          string  // 次偏好类型
	AvgReleaseYear     float64 // 收藏平均发布年份（偏好新游还是经典）
	FreeRatio          float64 // 免费游戏占比
	EarlyAccessCount   int     // 收藏中EA游戏数
	TotalFavCount      int     // 收藏总数
}

// scoredCandidate 带评分的候选游戏
type scoredCandidate struct {
	candidate   recommendCandidate
	genreScore  float64 // 类型匹配分
	priceScore  float64 // 价格契合分
	popScore    float64 // 热度分
	yearScore   float64 // 年代契合分
	totalScore  float64 // 综合评分
	matchGenres []string // 匹配到的类型（用于话术生成）
}

// GetRecommendedGames 基于用户收藏的多维度智能推荐
// 策略：类型匹配(40%) + 价格契合(25%) + 热度加分(20%) + 年代契合(15%)，综合评分精选
func GetRecommendedGames(userID int, limit int) ([]model.RecommendedGame, error) {
	if limit <= 0 {
		limit = 3
	}

	// 1. 获取用户已收藏的游戏ID
	var favGameIDs []int64
	if err := SteamDB.Model(&model.UserFavorite{}).Where("user_id=?", userID).Pluck("game_id", &favGameIDs).Error; err != nil {
		return nil, fmt.Errorf("获取收藏列表失败")
	}

	if len(favGameIDs) == 0 {
		return []model.RecommendedGame{}, nil
	}

	// 2. 构建多维度用户偏好画像
	prefs, err := buildUserPreference(favGameIDs)
	if err != nil {
		slog.Warn("推荐：构建用户偏好失败，使用默认值", "error", err)
		prefs = userPreference{AvgPrice: 15.0, AvgRecommendations: 10000, TotalFavCount: len(favGameIDs)}
	}

	// 3. 查询推荐候选：同类型 + 扩展类型，排除已收藏
	candidates, err := fetchRecommendCandidates(favGameIDs, prefs, limit)
	if err != nil || len(candidates) == 0 {
		// 降级：按热度全局推荐
		slog.Warn("推荐：同类型无候选，使用降级策略")
		candidates, err = fetchFallbackCandidates(favGameIDs, limit*3)
		if err != nil {
			return nil, fmt.Errorf("推荐查询失败")
		}
	}

	// 4. 多维度评分精选
	selected := scoreAndSelect(candidates, prefs, limit)

	// 5. 为每个推荐游戏生成理由并查询类型
	var results []model.RecommendedGame
	for _, s := range selected {
		genres := getGameGenres(s.candidate.ID)
		reason := generateRecommendReason(s, prefs, genres)
		results = append(results, model.RecommendedGame{
			ID:              s.candidate.ID,
			AppID:           s.candidate.AppID,
			Name:            s.candidate.Name,
			Price:           s.candidate.Price,
			IsFree:          s.candidate.IsFree,
			Recommendations: s.candidate.Recommendations,
			ReleaseYear:     s.candidate.ReleaseYear,
			Genres:          genres,
			Reason:          reason,
		})
	}

	return results, nil
}

// buildUserPreference 构建多维度用户偏好画像
func buildUserPreference(favGameIDs []int64) (userPreference, error) {
	var prefs userPreference
	prefs.TotalFavCount = len(favGameIDs)

	// 基础统计：均价、平均推荐数、平均年份、免费占比、EA数量
	type fullStats struct {
		AvgPrice           float64
		AvgRecommendations float64
		AvgReleaseYear     float64
		FreeCount          int
		EarlyAccessCount   int
	}
	var fs fullStats
	err := SteamDB.Table("steam_games").
		Select(`AVG(price) as avg_price,
			AVG(recommendations) as avg_recommendations,
			AVG(release_year) as avg_release_year,
			SUM(CASE WHEN is_free=1 THEN 1 ELSE 0 END) as free_count,
			SUM(CASE WHEN is_early_access=1 THEN 1 ELSE 0 END) as early_access_count`).
		Where("id IN ?", favGameIDs).
		Scan(&fs).Error
	if err != nil {
		// 尝试不含 is_early_access 字段的降级查询
		err = SteamDB.Table("steam_games").
			Select(`AVG(price) as avg_price,
				AVG(recommendations) as avg_recommendations,
				AVG(release_year) as avg_release_year,
				SUM(CASE WHEN is_free=1 THEN 1 ELSE 0 END) as free_count,
				0 as early_access_count`).
			Where("id IN ?", favGameIDs).
			Scan(&fs).Error
	}
	if err != nil {
		// 再降级：用 price 判断免费
		err = SteamDB.Table("steam_games").
			Select(`AVG(price) as avg_price,
				AVG(recommendations) as avg_recommendations,
				AVG(release_year) as avg_release_year,
				SUM(CASE WHEN price=0 THEN 1 ELSE 0 END) as free_count,
				0 as early_access_count`).
			Where("id IN ?", favGameIDs).
			Scan(&fs).Error
	}
	if err != nil {
		return prefs, err
	}

	prefs.AvgPrice = fs.AvgPrice
	prefs.AvgRecommendations = fs.AvgRecommendations
	prefs.AvgReleaseYear = fs.AvgReleaseYear
	prefs.EarlyAccessCount = fs.EarlyAccessCount
	if prefs.TotalFavCount > 0 {
		prefs.FreeRatio = float64(fs.FreeCount) / float64(prefs.TotalFavCount)
	}

	// 获取用户最喜欢的Top2类型
	type genreRow struct {
		Genre string
		Cnt   int
	}
	var topGenres []genreRow
	err = SteamDB.Table("steam_game_genres gg").
		Select("g.name as genre, COUNT(*) as cnt").
		Joins("JOIN steam_genres g ON gg.genre_id = g.id").
		Where("gg.game_id IN ?", favGameIDs).
		Group("g.name").
		Order("cnt DESC").
		Limit(2).
		Scan(&topGenres).Error
	if err == nil {
		if len(topGenres) > 0 {
			prefs.TopGenre = topGenres[0].Genre
		}
		if len(topGenres) > 1 {
			prefs.TopGenre2 = topGenres[1].Genre
		}
	}

	return prefs, nil
}

// fetchRecommendCandidates 获取类型匹配的候选游戏
func fetchRecommendCandidates(favGameIDs []int64, prefs userPreference, limit int) ([]recommendCandidate, error) {
	excludeIDs := favGameIDs
	if len(excludeIDs) == 0 {
		excludeIDs = []int64{-1}
	}

	// 获取与用户偏好类型匹配的游戏ID
	var matchGameIDs []int64
	genreNames := []string{}
	if prefs.TopGenre != "" {
		genreNames = append(genreNames, prefs.TopGenre)
	}
	if prefs.TopGenre2 != "" && prefs.TopGenre2 != prefs.TopGenre {
		genreNames = append(genreNames, prefs.TopGenre2)
	}

	if len(genreNames) > 0 {
		SteamDB.Table("steam_game_genres gg").
			Select("DISTINCT gg.game_id").
			Joins("JOIN steam_genres g ON gg.genre_id = g.id").
			Where("g.name IN ?", genreNames).
			Where("gg.game_id NOT IN ?", excludeIDs).
			Pluck("gg.game_id", &matchGameIDs)
	}

	if len(matchGameIDs) == 0 {
		return nil, fmt.Errorf("无类型匹配候选")
	}

	// 按推荐数降序取候选池（多取一些供后续精选）
	var candidates []recommendCandidate
	err := SteamDB.Table("steam_games").
		Select("id, appid, name, price, is_free, recommendations, release_year, is_early_access").
		Where("id IN ?", matchGameIDs).
		Order("recommendations DESC").
		Limit(limit * 5).
		Scan(&candidates).Error

	// is_early_access 字段可能不存在，降级查询
	if err != nil {
		err = SteamDB.Table("steam_games").
			Select("id, appid, name, price, is_free, recommendations, release_year, 0 as is_early_access").
			Where("id IN ?", matchGameIDs).
			Order("recommendations DESC").
			Limit(limit * 5).
			Scan(&candidates).Error
	}

	return candidates, err
}

// fetchFallbackCandidates 降级：全局热度推荐
func fetchFallbackCandidates(favGameIDs []int64, limit int) ([]recommendCandidate, error) {
	excludeIDs := favGameIDs
	if len(excludeIDs) == 0 {
		excludeIDs = []int64{-1}
	}

	var candidates []recommendCandidate
	err := SteamDB.Table("steam_games").
		Select("id, appid, name, price, is_free, recommendations, release_year, is_early_access").
		Where("id NOT IN ?", excludeIDs).
		Order("recommendations DESC").
		Limit(limit).
		Scan(&candidates).Error

	if err != nil {
		err = SteamDB.Table("steam_games").
			Select("id, appid, name, price, is_free, recommendations, release_year, 0 as is_early_access").
			Where("id NOT IN ?", excludeIDs).
			Order("recommendations DESC").
			Limit(limit).
			Scan(&candidates).Error
	}

	return candidates, err
}

// scoreAndSelect 多维度评分精选
// 权重：类型匹配 40% + 价格契合 25% + 热度 20% + 年代契合 15%
func scoreAndSelect(candidates []recommendCandidate, prefs userPreference, limit int) []scoredCandidate {
	// 获取每个候选游戏的类型，用于评分
	scored := make([]scoredCandidate, 0, len(candidates))
	for _, c := range candidates {
		var sc scoredCandidate
		sc.candidate = c

		// --- 类型匹配分 (0~1) ---
		gameGenres := getGameGenreList(c.ID)
		sc.matchGenres = []string{}
		for _, g := range gameGenres {
			if g == prefs.TopGenre && prefs.TopGenre != "" {
				sc.genreScore = 1.0
				sc.matchGenres = append(sc.matchGenres, g)
			} else if g == prefs.TopGenre2 && prefs.TopGenre2 != "" {
				if sc.genreScore < 0.6 {
					sc.genreScore = 0.6
				}
				sc.matchGenres = append(sc.matchGenres, g)
			}
		}

		// --- 价格契合分 (0~1) ---
		if c.IsFree == 1 && prefs.FreeRatio > 0.3 {
			// 用户偏好免费游戏
			sc.priceScore = 1.0
		} else if prefs.AvgPrice > 0 && c.IsFree == 0 {
			priceDiff := c.Price - prefs.AvgPrice
			if priceDiff < 0 {
				priceDiff = -priceDiff
			}
			// 价格差在均价30%以内满分，超出线性衰减
			threshold := prefs.AvgPrice * 0.3
			if threshold < 5 {
				threshold = 5 // 最低5美元容差
			}
			if priceDiff <= threshold {
				sc.priceScore = 1.0
			} else {
				sc.priceScore = max(0, 1.0-priceDiff/prefs.AvgPrice)
			}
			// 略低于均价有加分
			if c.Price < prefs.AvgPrice && c.Price > 0 {
				sc.priceScore = min(1.0, sc.priceScore+0.1)
			}
		} else if c.IsFree == 1 {
			sc.priceScore = 0.5 // 免费但用户不一定偏好
		}

		// --- 热度分 (0~1) ---
		if c.Recommendations > 100000 {
			sc.popScore = 1.0
		} else if c.Recommendations > 50000 {
			sc.popScore = 0.85
		} else if c.Recommendations > 10000 {
			sc.popScore = 0.65
		} else if c.Recommendations > 1000 {
			sc.popScore = 0.4
		} else if c.Recommendations > 100 {
			sc.popScore = 0.2
		} else {
			sc.popScore = 0.05
		}

		// --- 年代契合分 (0~1) ---
		if prefs.AvgReleaseYear > 0 && c.ReleaseYear > 0 {
			yearDiff := float64(c.ReleaseYear) - prefs.AvgReleaseYear
			if yearDiff < 0 {
				yearDiff = -yearDiff
			}
			// 3年以内满分，超出线性衰减
			if yearDiff <= 3 {
				sc.yearScore = 1.0
			} else if yearDiff <= 6 {
				sc.yearScore = 0.7
			} else if yearDiff <= 10 {
				sc.yearScore = 0.4
			} else {
				sc.yearScore = 0.1
			}
			// 新游加分（如果用户偏好新游）
			if prefs.AvgReleaseYear >= 2020 && c.ReleaseYear >= 2023 {
				sc.yearScore = min(1.0, sc.yearScore+0.15)
			}
		} else {
			sc.yearScore = 0.5 // 缺少年份数据给中间分
		}

		// --- 综合评分 ---
		sc.totalScore = sc.genreScore*0.4 + sc.priceScore*0.25 + sc.popScore*0.2 + sc.yearScore*0.15

		// EA偏好加分
		if c.IsEarlyAccess == 1 && prefs.EarlyAccessCount > 0 {
			sc.totalScore += 0.05
		}

		scored = append(scored, sc)
	}

	// 按综合评分降序排序
	for i := 0; i < len(scored); i++ {
		for j := i + 1; j < len(scored); j++ {
			if scored[j].totalScore > scored[i].totalScore {
				scored[i], scored[j] = scored[j], scored[i]
			}
		}
	}

	// 取前limit个，保证多样性：避免连续3个同类型
	result := make([]scoredCandidate, 0, limit)
	seenGenres := map[string]int{}
	for _, s := range scored {
		if len(result) >= limit {
			break
		}
		// 同一类型最多出现2次
		overLimit := false
		for _, g := range s.matchGenres {
			if seenGenres[g] >= 2 {
				overLimit = true
				break
			}
		}
		if overLimit && len(result) > 0 {
			continue // 跳过类型过度重复的
		}
		for _, g := range s.matchGenres {
			seenGenres[g]++
		}
		result = append(result, s)
	}

	// 如果多样性过滤导致结果不足，从剩余中补充
	if len(result) < limit {
		for _, s := range scored {
			if len(result) >= limit {
				break
			}
			alreadyAdded := false
			for _, r := range result {
				if r.candidate.ID == s.candidate.ID {
					alreadyAdded = true
					break
				}
			}
			if !alreadyAdded {
				result = append(result, s)
			}
		}
	}

	return result
}

// getGameGenreList 获取游戏类型名称列表
func getGameGenreList(gameID int64) []string {
	var names []string
	SteamDB.Table("steam_game_genres gg").
		Select("g.name").
		Joins("JOIN steam_genres g ON gg.genre_id = g.id").
		Where("gg.game_id=?", gameID).
		Pluck("g.name", &names)
	return names
}

// generateRecommendReason 生成推荐理由（多维度丰富话术）
func generateRecommendReason(sc scoredCandidate, prefs userPreference, genres string) string {
	c := sc.candidate
	var reasons []string

	// ===== 类型匹配话术 =====
	genreList := strings.Split(genres, ", ")
	topGenreMatch := false
	topGenre2Match := false
	for _, g := range genreList {
		g = strings.TrimSpace(g)
		if g == prefs.TopGenre && prefs.TopGenre != "" {
			topGenreMatch = true
		}
		if g == prefs.TopGenre2 && prefs.TopGenre2 != "" {
			topGenre2Match = true
		}
	}
	if topGenreMatch {
		genreReasons := []string{
			fmt.Sprintf("你最近收藏了不少「%s」类游戏，这款绝对合你胃口！", prefs.TopGenre),
			fmt.Sprintf("同为「%s」系佳作，错过就太可惜了～", prefs.TopGenre),
			fmt.Sprintf("你的收藏夹里「%s」味太浓了，来尝尝这道新菜！", prefs.TopGenre),
			fmt.Sprintf("检测到你的「%s」雷达已开启，锁定目标！", prefs.TopGenre),
			fmt.Sprintf("你偏爱的「%s」类型又添一员猛将！", prefs.TopGenre),
			fmt.Sprintf("你似乎对「%s」情有独钟，这款定会让你爱不释手！", prefs.TopGenre),
			fmt.Sprintf("你的「%s」收藏可以再加一员了，别犹豫！", prefs.TopGenre),
			fmt.Sprintf("看来你是「%s」的铁粉，这一款不能错过！", prefs.TopGenre),
		}
		reasons = append(reasons, genreReasons[randInt(len(genreReasons))])
	}
	if topGenre2Match && prefs.TopGenre2 != prefs.TopGenre {
		genre2Reasons := []string{
			fmt.Sprintf("也属于你感兴趣的「%s」领域，一鱼两吃！", prefs.TopGenre2),
			fmt.Sprintf("跨界「%s」风格，给收藏加点儿不一样的调味！", prefs.TopGenre2),
			fmt.Sprintf("「%s」赛道再推荐一款，口碑在线！", prefs.TopGenre2),
			fmt.Sprintf("你在「%s」方向的收藏还可以更丰富，来看看这款！", prefs.TopGenre2),
			fmt.Sprintf("没想到「%s」也能这么好玩？为你安利这一款！", prefs.TopGenre2),
		}
		reasons = append(reasons, genre2Reasons[randInt(len(genre2Reasons))])
	}

	// ===== 价格契合话术 =====
	priceDiff := c.Price - prefs.AvgPrice
	if prefs.AvgPrice > 0 && c.IsFree == 0 {
		if priceDiff < 0 {
			priceDiff = -priceDiff
		}
		if priceDiff <= prefs.AvgPrice*0.3 {
			priceReasons := []string{
				"价格跟你收藏的均价差不多，稳！",
				"入手门槛刚好在你舒适区内～",
				"性价比在线，钱包不会抗议的！",
				"价格很对味，和你常玩的那些差不多一个档次！",
				"预算友好型推荐，放心入手！",
			}
			reasons = append(reasons, priceReasons[randInt(len(priceReasons))])
		} else if c.Price < prefs.AvgPrice {
			cheapReasons := []string{
				"比你的收藏均价还低，薅羊毛的机会来了！",
				"价格亲民，试试又不亏～",
				"物美价廉，少喝杯奶茶就能拿下！",
				"白菜价好游戏，不入手就是亏！",
				"实惠之选！低价也能玩出高品质！",
			}
			reasons = append(reasons, cheapReasons[randInt(len(cheapReasons))])
		} else {
			premiumReasons := []string{
				"虽然略贵但品质值得，收藏家的眼光不会差！",
				"一分钱一分货，好游戏不怕比价格！",
				"贵有贵的道理，这款绝对值回票价！",
				"高品质大作，值得你投资！",
			}
			reasons = append(reasons, premiumReasons[randInt(len(premiumReasons))])
		}
	} else if c.IsFree == 1 {
		freeReasons := []string{
			"免费游戏！零成本快乐，不玩白不玩～",
			"白嫖党狂喜！这款免费大作必须冲！",
			"0元入坑，快乐不打折！",
			"免费也能玩到好东西，快来看看！",
			"零门槛体验，不花一分钱也能嗨！",
		}
		reasons = append(reasons, freeReasons[randInt(len(freeReasons))])
	}

	// ===== 热度话术 =====
	if c.Recommendations > 100000 {
		popReasons := []string{
			"百万玩家吹爆的神作，闭眼入就对了！",
			"人气爆炸！大家都在玩，你还不来？",
			"全网爆赞，错过等于错过一个时代！",
			"超级热门！你收藏夹里的C位预定！",
			"殿堂级人气，说它是必玩神作不过分！",
			"现象级大作，全世界都在安利这一款！",
		}
		reasons = append(reasons, popReasons[randInt(len(popReasons))])
	} else if c.Recommendations > 50000 {
		popReasons := []string{
			"五万+玩家力荐，品质有口皆碑！",
			"人气口碑双丰收，加入收藏不踩雷！",
			"热度和质量都在线，值得信赖！",
		}
		reasons = append(reasons, popReasons[randInt(len(popReasons))])
	} else if c.Recommendations > 10000 {
		hotReasons := []string{
			"口碑炸裂，万人好评不是盖的！",
			"玩家社区一致推荐，质量有保障！",
			"万赞认证的好游戏，实力说话！",
			"热度稳步上升中，上车正当时！",
		}
		reasons = append(reasons, hotReasons[randInt(len(hotReasons))])
	} else if c.Recommendations > 1000 {
		indieReasons := []string{
			"小众宝藏，玩过的人都说真香！",
			"被低估的佳作，品味之选！",
			"懂行的玩家才知道的隐藏好货～",
			"潜力股！口碑正在发酵中，先入为敬！",
		}
		reasons = append(reasons, indieReasons[randInt(len(indieReasons))])
	}

	// ===== 年代契合话术 =====
	if prefs.AvgReleaseYear > 0 && c.ReleaseYear > 0 {
		yearDiff := float64(c.ReleaseYear) - prefs.AvgReleaseYear
		if c.ReleaseYear >= 2024 && prefs.AvgReleaseYear >= 2020 {
			yearReasons := []string{
				"新鲜出炉！和你一样爱追新游的玩家不会错过！",
				"最新大作！你收藏里的年度新面孔～",
				"紧跟潮流！这款新游和你的收藏风格超搭！",
			}
			reasons = append(reasons, yearReasons[randInt(len(yearReasons))])
		} else if yearDiff >= -3 && yearDiff <= 3 {
			yearReasons := []string{
				"和你收藏的游戏同期出品，年代感满分！",
				"同一时代的佳作，画风气质都很搭！",
			}
			reasons = append(reasons, yearReasons[randInt(len(yearReasons))])
		} else if c.ReleaseYear < 2015 {
			classicReasons := []string{
				"经典永不过时！老牌神作，值得收藏！",
				"时光沉淀的佳作，历久弥新的游戏体验！",
				"复古玩家的心头好，旧时光里的宝藏！",
			}
			reasons = append(reasons, classicReasons[randInt(len(classicReasons))])
		}
	}

	// ===== EA抢先体验话术 =====
	if c.IsEarlyAccess == 1 {
		eaReasons := []string{
			"抢先体验中！提前上车，见证成长的乐趣！",
			"EA阶段就人气爆棚，正式版必然更炸！",
			"正在开发中的潜力股，你的反馈可能改变游戏方向！",
		}
		reasons = append(reasons, eaReasons[randInt(len(eaReasons))])
	}

	// ===== 兜底话术 =====
	if len(reasons) == 0 {
		fallbackReasons := []string{
			"基于你的游戏偏好精心挑选！",
			"你的游戏地图又解锁了一块新区域 🗺️",
			"收藏越多，推荐越准！再加几款试试？",
			"系统为你导航到下一站游戏目的地！",
			"你的游戏品味独一无二，这款为你量身定做！",
			"穿越海量游戏库，只为你找到这一款！",
		}
		return fallbackReasons[randInt(len(fallbackReasons))]
	}

	// 如果只有1条理由，补充一条通用夸赞
	if len(reasons) == 1 {
		extraReasons := []string{
			"整体表现相当出色！",
			"综合评价很高，值得一试！",
			"玩家口碑相当不错！",
			"品质过硬，放心入手！",
		}
		reasons = append(reasons, extraReasons[randInt(len(extraReasons))])
	}

	return strings.Join(reasons, " ")
}

// randInt 返回 [0, n) 的伪随机整数（线程安全）
func randInt(n int) int {
	if n <= 0 {
		return 0
	}
	return rand.Intn(n)
}

// CleanOrphanFavorites 清理脏数据：删除 game_id 在 steam_games 表中不存在的收藏记录
// 之前的bug导致 game_id 存的是 appid 而非 steam_games.id，这些记录需要清理
func CleanOrphanFavorites() int64 {
	result := SteamDB.Exec(`DELETE FROM user_favorite WHERE game_id NOT IN (SELECT id FROM steam_games)`)
	if result.Error != nil {
		slog.Error("清理孤立收藏记录失败", "error", result.Error)
		return 0
	}
	if result.RowsAffected > 0 {
		slog.Info("已清理孤立收藏记录", "count", result.RowsAffected)
	}

	// 清理重复收藏记录：保留最小id，删除重复的 (user_id, game_id) 记录
	result2 := SteamDB.Exec(`DELETE FROM user_favorite WHERE id NOT IN (SELECT min_id FROM (SELECT MIN(id) as min_id FROM user_favorite GROUP BY user_id, game_id) t)`)
	if result2.Error != nil {
		slog.Error("清理重复收藏记录失败", "error", result2.Error)
		return result.RowsAffected
	}
	if result2.RowsAffected > 0 {
		slog.Info("已清理重复收藏记录", "count", result2.RowsAffected)
	}

	return result.RowsAffected + result2.RowsAffected
}
