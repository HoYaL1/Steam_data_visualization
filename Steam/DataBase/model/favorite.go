package model

import "time"

// UserFavorite 用户收藏模型
type UserFavorite struct {
	ID        int64     `gorm:"primary_key;AUTO_INCREMENT" json:"id"`
	UserID    int       `gorm:"column:user_id;not null;uniqueIndex:uk_user_game" json:"user_id"`
	GameID    int64     `gorm:"column:game_id;not null;uniqueIndex:uk_user_game" json:"game_id"`
	CreatedAt time.Time `gorm:"column:created_at" json:"created_at"`
}

func (UserFavorite) TableName() string {
	return "user_favorite"
}

// FavoriteGameInfo 收藏列表中带游戏信息的结构（用于联表查询返回）
type FavoriteGameInfo struct {
	FavID           int64   `gorm:"column:fav_id" json:"fav_id"`
	GameID          int64   `gorm:"column:game_id" json:"game_id"`
	AppID           int     `gorm:"column:appid" json:"appid"`
	GameName        string  `gorm:"column:game_name" json:"game_name"`
	Price           float64 `json:"price"`
	Recommendations int     `json:"recommendations"`
	ReleaseYear     int     `gorm:"column:release_year" json:"release_year"`
	IsFree          int     `gorm:"column:is_free" json:"is_free"`
	Genres          string  `json:"genres"`     // 逗号分隔的类型名称
	CreatedAt       string  `json:"created_at"` // 收藏时间
}

// FavoriteStats 收藏统计画像
type FavoriteStats struct {
	TotalCount       int              `json:"total_count"`
	AvgPrice         float64          `json:"avg_price"`
	FreeCount        int              `json:"free_count"`
	FreeRatio        float64          `json:"free_ratio"`
	AvgRecommendations float64        `json:"avg_recommendations"`
	GenreDistribution []GenreCountItem `json:"genre_distribution"`
}

// GenreCount 类型计数项
type GenreCountItem struct {
	Genre string `json:"genre"`
	Count int    `json:"count"`
}

// RecommendedGame 推荐游戏结构
type RecommendedGame struct {
	ID              int64   `json:"id"`
	AppID           int     `json:"appid"`
	Name            string  `json:"name"`
	Price           float64 `json:"price"`
	IsFree          int     `json:"is_free"`
	Recommendations int     `json:"recommendations"`
	ReleaseYear     int     `json:"release_year"`
	Genres          string  `json:"genres"`
	Reason          string  `json:"reason"`
}
