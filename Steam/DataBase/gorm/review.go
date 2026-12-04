package DataBase

import (
	"Steam/DataBase/model"
	"fmt"
	"log/slog"

	"gorm.io/gorm"
)

// CreateOrUpdateReview 创建或更新评论（同一用户对同一游戏只能有一条评论）
func CreateOrUpdateReview(userID int, gameID int64, rating int, commentText string) (*model.GameReview, error) {
	// 参数校验
	if rating < 1 || rating > 5 {
		return nil, fmt.Errorf("评分必须在1-5之间")
	}
	if commentText == "" {
		return nil, fmt.Errorf("评论内容不能为空")
	}
	// 验证游戏是否存在
	if _, err := GetGameByID(gameID); err != nil {
		return nil, fmt.Errorf("游戏不存在")
	}

	var review model.GameReview
	result := SteamDB.Where("user_id = ? AND game_id = ?", userID, gameID).First(&review)
	if result.Error == nil {
		// 已有评论 → 更新
		updates := map[string]interface{}{
			"rating":       rating,
			"comment_text": commentText,
		}
		if err := SteamDB.Model(&review).Updates(updates).Error; err != nil {
			slog.Error("更新评论失败", "review_id", review.ID, "error", err)
			return nil, fmt.Errorf("更新评论失败")
		}
		review.Rating = rating
		review.CommentText = commentText
		return &review, nil
	}

	// 新建评论
	review = model.GameReview{
		GameID:      gameID,
		UserID:      userID,
		Rating:      rating,
		CommentText: commentText,
	}
	if err := SteamDB.Create(&review).Error; err != nil {
		slog.Error("创建评论失败", "user_id", userID, "game_id", gameID, "error", err)
		return nil, fmt.Errorf("创建评论失败")
	}
	return &review, nil
}

// DeleteReview 删除评论（仅管理员或评论作者可操作）
func DeleteReview(reviewID int64, userID int, userRole string) error {
	var review model.GameReview
	if err := SteamDB.First(&review, reviewID).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			return fmt.Errorf("评论不存在")
		}
		return fmt.Errorf("查询评论失败")
	}
	// 权限校验：只有评论作者或管理员可删除
	if review.UserID != userID && userRole != string(model.RoleAdmin) {
		return fmt.Errorf("无权删除此评论")
	}
	if err := SteamDB.Delete(&review).Error; err != nil {
		slog.Error("删除评论失败", "review_id", reviewID, "error", err)
		return fmt.Errorf("删除评论失败")
	}
	return nil
}

// GetReviewList 获取评论列表（支持分页和按游戏ID筛选）
func GetReviewList(gameID int64, page, pageSize int) ([]model.ReviewWithUser, int64, error) {
	var reviews []model.ReviewWithUser
	var total int64

	query := SteamDB.Table("game_reviews r").
		Select("r.id, r.game_id, r.user_id, r.rating, r.comment_text, r.created_at, r.updated_at, u.nickname, u.avatar, g.name as game_name, g.appid").
		Joins("LEFT JOIN user u ON r.user_id = u.id").
		Joins("LEFT JOIN steam_games g ON r.game_id = g.id")

	if gameID > 0 {
		query = query.Where("r.game_id = ?", gameID)
	}

	// 计算总数
	countQuery := SteamDB.Table("game_reviews r")
	if gameID > 0 {
		countQuery = countQuery.Where("r.game_id = ?", gameID)
	}
	countQuery.Count(&total)

	// 分页查询
	offset := (page - 1) * pageSize
	if err := query.Order("r.created_at DESC").Offset(offset).Limit(pageSize).Find(&reviews).Error; err != nil {
		slog.Error("获取评论列表失败", "error", err)
		return nil, 0, fmt.Errorf("获取评论列表失败")
	}
	return reviews, total, nil
}

// GetGameReviewStats 获取某游戏的评论统计
func GetGameReviewStats(gameID int64) (*model.GameReviewStats, error) {
	var stats model.GameReviewStats
	err := SteamDB.Table("game_reviews r").
		Select("r.game_id, g.name as game_name, g.appid, COUNT(*) as review_count, AVG(r.rating) as avg_rating").
		Joins("JOIN steam_games g ON r.game_id = g.id").
		Where("r.game_id = ?", gameID).
		Group("r.game_id").
		First(&stats).Error
	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, fmt.Errorf("该游戏暂无评论")
		}
		return nil, fmt.Errorf("获取评论统计失败")
	}
	return &stats, nil
}

// GetUserReviewForGame 获取用户对某游戏的评论
func GetUserReviewForGame(userID int, gameID int64) (*model.GameReview, error) {
	var review model.GameReview
	if err := SteamDB.Where("user_id = ? AND game_id = ?", userID, gameID).First(&review).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, nil // 没有评论，返回nil不报错
		}
		return nil, fmt.Errorf("查询评论失败")
	}
	return &review, nil
}

// GetRecentReviews 获取最新评论（首页展示用）
func GetRecentReviews(limit int) ([]model.ReviewWithUser, error) {
	var reviews []model.ReviewWithUser
	err := SteamDB.Table("game_reviews r").
		Select("r.id, r.game_id, r.user_id, r.rating, r.comment_text, r.created_at, r.updated_at, u.nickname, u.avatar, g.name as game_name, g.appid").
		Joins("LEFT JOIN user u ON r.user_id = u.id").
		Joins("LEFT JOIN steam_games g ON r.game_id = g.id").
		Order("r.created_at DESC").
		Limit(limit).
		Find(&reviews).Error
	if err != nil {
		slog.Error("获取最新评论失败", "error", err)
		return nil, fmt.Errorf("获取最新评论失败")
	}
	return reviews, nil
}
