package DataBase

import (
	"Steam/DataBase/model"
	"encoding/json"
	"fmt"
	"log/slog"

	"gorm.io/gorm"
)

// ========== 帖子 CRUD ==========

// CreatePost 创建帖子
func CreatePost(userID int, gameID *int64, title, content, category, tags, images, videos string) (*model.ForumPost, error) {
	if title == "" {
		return nil, fmt.Errorf("标题不能为空")
	}
	if content == "" {
		return nil, fmt.Errorf("内容不能为空")
	}
	validCategories := map[string]bool{"strategy": true, "review": true, "rant": true, "teamup": true}
	if !validCategories[category] {
		return nil, fmt.Errorf("无效的帖子类型")
	}
	// 验证关联游戏是否存在
	if gameID != nil && *gameID > 0 {
		if _, err := GetGameByID(*gameID); err != nil {
			return nil, fmt.Errorf("关联游戏不存在")
		}
	}

	post := model.ForumPost{
		GameID:   gameID,
		UserID:   userID,
		Title:    title,
		Content:  content,
		Category: model.PostCategory(category),
		Tags:     tags,
		Images:   images,
		Videos:   videos,
	}
	if err := SteamDB.Create(&post).Error; err != nil {
		slog.Error("创建帖子失败", "user_id", userID, "error", err)
		return nil, fmt.Errorf("创建帖子失败")
	}
	return &post, nil
}

// UpdatePost 更新帖子
func UpdatePost(postID int64, userID int, userRole string, title, content, category, tags, images, videos string) error {
	var post model.ForumPost
	if err := SteamDB.First(&post, postID).Error; err != nil {
		return fmt.Errorf("帖子不存在")
	}
	if post.UserID != userID && userRole != string(model.RoleAdmin) {
		return fmt.Errorf("无权修改此帖子")
	}

	updates := map[string]interface{}{}
	if title != "" {
		updates["title"] = title
	}
	if content != "" {
		updates["content"] = content
	}
	if category != "" {
		validCategories := map[string]bool{"strategy": true, "review": true, "rant": true, "teamup": true}
		if !validCategories[category] {
			return fmt.Errorf("无效的帖子类型")
		}
		updates["category"] = category
	}
	if tags != "" {
		updates["tags"] = tags
	}
	updates["images"] = images
	updates["videos"] = videos

	if err := SteamDB.Model(&post).Updates(updates).Error; err != nil {
		slog.Error("更新帖子失败", "post_id", postID, "error", err)
		return fmt.Errorf("更新帖子失败")
	}
	return nil
}

// DeletePost 删除帖子（作者或管理员）
func DeletePost(postID int64, userID int, userRole string) error {
	var post model.ForumPost
	if err := SteamDB.First(&post, postID).Error; err != nil {
		return fmt.Errorf("帖子不存在")
	}
	if post.UserID != userID && userRole != string(model.RoleAdmin) {
		return fmt.Errorf("无权删除此帖子")
	}
	// 删除帖子及其所有评论
	tx := SteamDB.Begin()
	if err := tx.Where("target_type='post' AND target_id=?", postID).Delete(&model.ForumComment{}).Error; err != nil {
		tx.Rollback()
		return fmt.Errorf("删除帖子评论失败")
	}
	if err := tx.Delete(&post).Error; err != nil {
		tx.Rollback()
		return fmt.Errorf("删除帖子失败")
	}
	tx.Commit()
	return nil
}

// GetPostList 获取帖子列表（支持分页、排序、分类筛选、游戏筛选）
func GetPostList(gameID int64, category, sort string, page, pageSize int) ([]model.PostWithUser, int64, error) {
	var posts []model.PostWithUser
	var total int64

	query := SteamDB.Table("forum_posts p").
		Select("p.id, p.game_id, p.user_id, p.title, p.content, p.category, p.tags, p.images, p.videos, p.view_count, p.like_count, p.dislike_count, p.comment_count, p.is_pinned, p.is_hot, p.created_at, p.updated_at, u.nickname, u.avatar, g.name as game_name, g.appid").
		Joins("LEFT JOIN user u ON p.user_id = u.id").
		Joins("LEFT JOIN steam_games g ON p.game_id = g.id")

	countQuery := SteamDB.Table("forum_posts p")

	if gameID > 0 {
		query = query.Where("p.game_id = ?", gameID)
		countQuery = countQuery.Where("p.game_id = ?", gameID)
	}
	if category != "" {
		query = query.Where("p.category = ?", category)
		countQuery = countQuery.Where("p.category = ?", category)
	}

	countQuery.Count(&total)

	// 排序：置顶帖子始终在最前
	orderClause := "p.is_pinned DESC, "
	switch sort {
	case "hot":
		orderClause += "p.like_count DESC, p.view_count DESC, p.created_at DESC"
	case "likes":
		orderClause += "p.like_count DESC, p.created_at DESC"
	default: // "latest"
		orderClause += "p.created_at DESC"
	}

	offset := (page - 1) * pageSize
	if err := query.Order(orderClause).Offset(offset).Limit(pageSize).Find(&posts).Error; err != nil {
		slog.Error("获取帖子列表失败", "error", err)
		return nil, 0, fmt.Errorf("获取帖子列表失败")
	}
	return posts, total, nil
}

// GetPostByID 获取帖子详情（含浏览量+1）
func GetPostByID(postID int64) (*model.PostWithUser, error) {
	var post model.PostWithUser
	err := SteamDB.Table("forum_posts p").
		Select("p.id, p.game_id, p.user_id, p.title, p.content, p.category, p.tags, p.images, p.videos, p.view_count, p.like_count, p.dislike_count, p.comment_count, p.is_pinned, p.is_hot, p.created_at, p.updated_at, u.nickname, u.avatar, g.name as game_name, g.appid").
		Joins("LEFT JOIN user u ON p.user_id = u.id").
		Joins("LEFT JOIN steam_games g ON p.game_id = g.id").
		Where("p.id = ?", postID).
		First(&post).Error
	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, fmt.Errorf("帖子不存在")
		}
		return nil, fmt.Errorf("查询帖子失败")
	}

	// 浏览量+1
	SteamDB.Model(&model.ForumPost{}).Where("id = ?", postID).UpdateColumn("view_count", gorm.Expr("view_count + 1"))

	return &post, nil
}

// ========== 评论 CRUD ==========

// CreateComment 创建评论
func CreateComment(userID int, targetType string, targetID int64, content string, parentID int64) (*model.ForumComment, error) {
	if content == "" {
		return nil, fmt.Errorf("评论内容不能为空")
	}
	if targetType != "post" && targetType != "review" {
		return nil, fmt.Errorf("无效的评论目标类型")
	}

	comment := model.ForumComment{
		TargetType: targetType,
		TargetID:   targetID,
		UserID:     userID,
		Content:    content,
		ParentID:   parentID,
	}
	if err := SteamDB.Create(&comment).Error; err != nil {
		slog.Error("创建评论失败", "user_id", userID, "error", err)
		return nil, fmt.Errorf("创建评论失败")
	}

	// 更新帖子评论计数
	if targetType == "post" {
		SteamDB.Model(&model.ForumPost{}).Where("id = ?", targetID).UpdateColumn("comment_count", gorm.Expr("comment_count + 1"))
	}

	return &comment, nil
}

// DeleteComment 删除评论（作者或管理员）
func DeleteComment(commentID int64, userID int, userRole string) error {
	var comment model.ForumComment
	if err := SteamDB.First(&comment, commentID).Error; err != nil {
		return fmt.Errorf("评论不存在")
	}
	if comment.UserID != userID && userRole != string(model.RoleAdmin) {
		return fmt.Errorf("无权删除此评论")
	}
	if err := SteamDB.Delete(&comment).Error; err != nil {
		return fmt.Errorf("删除评论失败")
	}
	// 更新帖子评论计数
	if comment.TargetType == "post" {
		SteamDB.Model(&model.ForumPost{}).Where("id = ?", comment.TargetID).UpdateColumn("comment_count", gorm.Expr("GREATEST(comment_count - 1, 0)"))
	}
	return nil
}

// GetCommentList 获取评论列表
func GetCommentList(targetType string, targetID int64, sort string, page, pageSize int) ([]model.CommentWithUser, int64, error) {
	var comments []model.CommentWithUser
	var total int64

	query := SteamDB.Table("forum_comments c").
		Select("c.id, c.target_type, c.target_id, c.user_id, c.content, c.parent_id, c.like_count, c.dislike_count, c.report_count, c.created_at, u.nickname, u.avatar").
		Joins("LEFT JOIN user u ON c.user_id = u.id").
		Where("c.target_type = ? AND c.target_id = ?", targetType, targetID)

	countQuery := SteamDB.Table("forum_comments c").
		Where("c.target_type = ? AND c.target_id = ?", targetType, targetID)
	countQuery.Count(&total)

	switch sort {
	case "likes":
		query = query.Order("c.like_count DESC, c.created_at DESC")
	default: // "latest"
		query = query.Order("c.created_at DESC")
	}

	offset := (page - 1) * pageSize
	if err := query.Offset(offset).Limit(pageSize).Find(&comments).Error; err != nil {
		slog.Error("获取评论列表失败", "error", err)
		return nil, 0, fmt.Errorf("获取评论列表失败")
	}
	return comments, total, nil
}

// ========== 多维评分 ==========

// CreateOrUpdateRating 创建或更新多维评分
func CreateOrUpdateRating(userID int, gameID int64, story, graphics, gameplay, optimization int) (*model.GameRating, error) {
	if story < 1 || story > 5 || graphics < 1 || graphics > 5 || gameplay < 1 || gameplay > 5 || optimization < 1 || optimization > 5 {
		return nil, fmt.Errorf("评分必须在1-5之间")
	}
	if _, err := GetGameByID(gameID); err != nil {
		return nil, fmt.Errorf("游戏不存在")
	}

	var rating model.GameRating
	result := SteamDB.Where("user_id = ? AND game_id = ?", userID, gameID).First(&rating)
	if result.Error == nil {
		// 更新
		updates := map[string]interface{}{
			"story_rating":        story,
			"graphics_rating":     graphics,
			"gameplay_rating":     gameplay,
			"optimization_rating": optimization,
		}
		if err := SteamDB.Model(&rating).Updates(updates).Error; err != nil {
			return nil, fmt.Errorf("更新评分失败")
		}
		rating.StoryRating = story
		rating.GraphicsRating = graphics
		rating.GameplayRating = gameplay
		rating.OptimizationRating = optimization
		return &rating, nil
	}

	// 新建
	rating = model.GameRating{
		GameID:             gameID,
		UserID:             userID,
		StoryRating:        story,
		GraphicsRating:     graphics,
		GameplayRating:     gameplay,
		OptimizationRating: optimization,
	}
	if err := SteamDB.Create(&rating).Error; err != nil {
		return nil, fmt.Errorf("创建评分失败")
	}
	return &rating, nil
}

// GetGameRatingStats 获取游戏多维评分统计
func GetGameRatingStats(gameID int64) (*model.GameRatingStats, error) {
	var stats model.GameRatingStats
	stats.GameID = gameID

	// 基本统计
	err := SteamDB.Table("game_ratings").
		Select("COUNT(*) as total_ratings, AVG(story_rating) as avg_story, AVG(graphics_rating) as avg_graphics, AVG(gameplay_rating) as avg_gameplay, AVG(optimization_rating) as avg_optimization").
		Where("game_id = ?", gameID).
		Scan(&stats).Error
	if err != nil {
		return nil, fmt.Errorf("获取评分统计失败")
	}

	if stats.TotalRatings == 0 {
		return &stats, nil
	}

	// 计算综合评分
	stats.AvgOverall = (stats.AvgStory + stats.AvgGraphics + stats.AvgGameplay + stats.AvgOptimization) / 4

	// 评分分布
	type DistRow struct {
		Rating int `json:"rating"`
		Count  int `json:"count"`
	}

	computeDist := func(col string) string {
		var rows []DistRow
		SteamDB.Table("game_ratings").
			Select(fmt.Sprintf("%s as rating, COUNT(*) as count", col)).
			Where("game_id = ?", gameID).
			Group(col).
			Scan(&rows)
		m := map[int]int{1: 0, 2: 0, 3: 0, 4: 0, 5: 0}
		for _, r := range rows {
			m[r.Rating] = r.Count
		}
		b, _ := json.Marshal(m)
		return string(b)
	}

	stats.StoryDistribution = computeDist("story_rating")
	stats.GraphicsDistribution = computeDist("graphics_rating")
	stats.GameplayDistribution = computeDist("gameplay_rating")
	stats.OptimizationDistribution = computeDist("optimization_rating")

	return &stats, nil
}

// GetUserRatingForGame 获取用户对某游戏的多维评分
func GetUserRatingForGame(userID int, gameID int64) (*model.GameRating, error) {
	var rating model.GameRating
	if err := SteamDB.Where("user_id = ? AND game_id = ?", userID, gameID).First(&rating).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, nil
		}
		return nil, fmt.Errorf("查询评分失败")
	}
	return &rating, nil
}

// ========== 用户互动 ==========

// ToggleInteraction 切换用户互动（点赞/踩/举报）
func ToggleInteraction(userID int, targetType string, targetID int64, action string) (string, error) {
	// 检查是否已存在
	var existing model.UserInteraction
	result := SteamDB.Where("user_id = ? AND target_type = ? AND target_id = ?", userID, targetType, targetID).First(&existing)

	if result.Error == nil {
		if existing.Action == model.InteractionAction(action) {
			// 取消操作
			SteamDB.Delete(&existing)
			updateTargetCount(targetType, targetID, action, -1)
			return "cancelled", nil
		}
		// 切换操作（如从like切换到dislike）
		oldAction := string(existing.Action)
		SteamDB.Delete(&existing)
		updateTargetCount(targetType, targetID, oldAction, -1)

		newInteraction := model.UserInteraction{
			UserID:     userID,
			TargetType: targetType,
			TargetID:   targetID,
			Action:     model.InteractionAction(action),
		}
		SteamDB.Create(&newInteraction)
		updateTargetCount(targetType, targetID, action, 1)
		return "created", nil
	}

	// 新建互动
	interaction := model.UserInteraction{
		UserID:     userID,
		TargetType: targetType,
		TargetID:   targetID,
		Action:     model.InteractionAction(action),
	}
	if err := SteamDB.Create(&interaction).Error; err != nil {
		return "", fmt.Errorf("操作失败")
	}
	updateTargetCount(targetType, targetID, action, 1)
	return "created", nil
}

// updateTargetCount 更新目标的计数
func updateTargetCount(targetType string, targetID int64, action string, delta int) {
	var column string
	switch action {
	case "like":
		column = "like_count"
	case "dislike":
		column = "dislike_count"
	case "report":
		column = "report_count"
	default:
		return
	}

	switch targetType {
	case "post":
		SteamDB.Model(&model.ForumPost{}).Where("id = ?", targetID).UpdateColumn(column, gorm.Expr(fmt.Sprintf("GREATEST(%s + %d, 0)", column, delta)))
	case "comment":
		SteamDB.Model(&model.ForumComment{}).Where("id = ?", targetID).UpdateColumn(column, gorm.Expr(fmt.Sprintf("GREATEST(%s + %d, 0)", column, delta)))
	}
}

// GetUserInteractions 批量获取用户对多个目标的互动状态
func GetUserInteractions(userID int, targetType string, targetIDs []int64) (map[int64]map[string]bool, error) {
	result := make(map[int64]map[string]bool)
	if len(targetIDs) == 0 {
		return result, nil
	}

	var interactions []model.UserInteraction
	SteamDB.Where("user_id = ? AND target_type = ? AND target_id IN ?", userID, targetType, targetIDs).Find(&interactions)

	for _, inter := range interactions {
		if result[inter.TargetID] == nil {
			result[inter.TargetID] = make(map[string]bool)
		}
		result[inter.TargetID][string(inter.Action)] = true
	}
	return result, nil
}

// ========== 侧边栏数据 ==========

// GetHotGames 获取热门游戏榜单
func GetHotGames(limit int) ([]model.HotGame, error) {
	var games []model.HotGame
	err := SteamDB.Table("steam_games g").
		Select("g.id, g.appid, g.name, g.price, g.is_free, g.recommendations, g.release_year, COALESCE(r.review_count, 0) as review_count, COALESCE(r.avg_rating, 0) as avg_rating").
		Joins("LEFT JOIN (SELECT game_id, COUNT(*) as review_count, AVG(rating) as avg_rating FROM game_reviews GROUP BY game_id) r ON r.game_id = g.id").
		Order("g.recommendations DESC").
		Limit(limit).
		Find(&games).Error
	if err != nil {
		return nil, fmt.Errorf("获取热门游戏失败")
	}
	return games, nil
}

// GetActiveUsers 获取活跃用户排行
func GetActiveUsers(limit int) ([]model.ActiveUser, error) {
	var users []model.ActiveUser
	err := SteamDB.Table("user u").
		Select("u.id, u.nickname, u.avatar, COALESCE(p.post_count, 0) as post_count, COALESCE(c.comment_count, 0) as comment_count").
		Joins("LEFT JOIN (SELECT user_id, COUNT(*) as post_count FROM forum_posts GROUP BY user_id) p ON p.user_id = u.id").
		Joins("LEFT JOIN (SELECT user_id, COUNT(*) as comment_count FROM forum_comments GROUP BY user_id) c ON c.user_id = u.id").
		Where("p.post_count > 0 OR c.comment_count > 0").
		Order("(COALESCE(p.post_count, 0) + COALESCE(c.comment_count, 0)) DESC").
		Limit(limit).
		Find(&users).Error
	if err != nil {
		return nil, fmt.Errorf("获取活跃用户失败")
	}
	return users, nil
}

// GetRecentComments 获取最新评论动态
func GetRecentComments(limit int) ([]model.CommentWithUser, error) {
	var comments []model.CommentWithUser
	err := SteamDB.Table("forum_comments c").
		Select("c.id, c.target_type, c.target_id, c.user_id, c.content, c.parent_id, c.like_count, c.dislike_count, c.report_count, c.created_at, u.nickname, u.avatar").
		Joins("LEFT JOIN user u ON c.user_id = u.id").
		Order("c.created_at DESC").
		Limit(limit).
		Find(&comments).Error
	if err != nil {
		return nil, fmt.Errorf("获取最新评论失败")
	}
	return comments, nil
}

// GetGameDetail 获取游戏详情页完整信息
func GetGameDetail(gameID int64) (*model.GameDetailInfo, error) {
	var game model.SteamGame
	if err := SteamDB.Where("id = ?", gameID).First(&game).Error; err != nil {
		return nil, fmt.Errorf("游戏不存在")
	}

	info := &model.GameDetailInfo{
		ID:              game.ID,
		AppID:           game.AppID,
		Name:            game.Name,
		ReleaseYear:     game.ReleaseYear,
		ReleaseDate:     game.ReleaseDate,
		Price:           game.Price,
		Recommendations: game.Recommendations,
		IsFree:          game.IsFree,
	}

	// 评论统计
	var reviewCount int64
	var avgRating float64
	SteamDB.Table("game_reviews").Where("game_id = ?", gameID).Count(&reviewCount)
	SteamDB.Table("game_reviews").Where("game_id = ?", gameID).Select("AVG(rating)").Scan(&avgRating)
	info.ReviewCount = int(reviewCount)
	info.AvgRating = avgRating

	// 多维评分统计
	ratingStats, _ := GetGameRatingStats(gameID)
	if ratingStats != nil && ratingStats.TotalRatings > 0 {
		info.RatingStats = ratingStats
	}

	return info, nil
}
