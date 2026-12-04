package model

import "time"

// GameReview 游戏评论模型
type GameReview struct {
	ID          int64     `gorm:"primary_key;AUTO_INCREMENT" json:"id"`
	GameID      int64     `gorm:"column:game_id;not null;uniqueIndex:uk_user_game_review" json:"game_id"`
	UserID      int       `gorm:"column:user_id;not null;uniqueIndex:uk_user_game_review" json:"user_id"`
	Rating      int       `gorm:"column:rating;not null;default:0" json:"rating"`               // 1-5星, 0=未评分
	CommentText string    `gorm:"column:comment_text;type:text" json:"comment_text"`
	CreatedAt   time.Time `gorm:"column:created_at" json:"created_at"`
	UpdatedAt   time.Time `gorm:"column:updated_at" json:"updated_at"`
}

func (GameReview) TableName() string {
	return "game_reviews"
}

// ReviewWithUser 评论列表项（联表查询带用户信息）
type ReviewWithUser struct {
	ID          int64  `gorm:"column:id" json:"id"`
	GameID      int64  `gorm:"column:game_id" json:"game_id"`
	UserID      int    `gorm:"column:user_id" json:"user_id"`
	Rating      int    `gorm:"column:rating" json:"rating"`
	CommentText string `gorm:"column:comment_text" json:"comment_text"`
	CreatedAt   string `gorm:"column:created_at" json:"created_at"`
	UpdatedAt   string `gorm:"column:updated_at" json:"updated_at"`
	Nickname    string `gorm:"column:nickname" json:"nickname"`
	Avatar      string `gorm:"column:avatar" json:"avatar"`
	GameName    string `gorm:"column:game_name" json:"game_name"`
	AppID       int    `gorm:"column:appid" json:"appid"`
}

// ReviewWithGameStats 带游戏统计的评论聚合
type GameReviewStats struct {
	GameID      int64   `json:"game_id"`
	GameName    string  `json:"game_name"`
	AppID       int     `json:"appid"`
	ReviewCount int     `json:"review_count"`
	AvgRating   float64 `json:"avg_rating"`
}
