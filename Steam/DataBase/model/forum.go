package model

import "time"

// ===== 论坛帖子 =====

// PostCategory 帖子类型枚举
type PostCategory string

const (
	CategoryStrategy PostCategory = "strategy" // 游戏攻略
	CategoryReview   PostCategory = "review"   // 游戏评测
	CategoryRant     PostCategory = "rant"     // 游戏吐槽
	CategoryTeamUp   PostCategory = "teamup"   // 游戏组队
)

// ForumPost 论坛帖子模型
type ForumPost struct {
	ID           int64        `gorm:"primary_key;AUTO_INCREMENT" json:"id"`
	GameID       *int64       `gorm:"column:game_id;index" json:"game_id"`                          // 关联游戏ID，可为空
	UserID       int          `gorm:"column:user_id;not null;index" json:"user_id"`
	Title        string       `gorm:"column:title;type:varchar(200);not null" json:"title"`
	Content      string       `gorm:"column:content;type:text" json:"content"`
	Category     PostCategory `gorm:"column:category;type:enum('strategy','review','rant','teamup');not null;default:'strategy'" json:"category"`
	Tags         string       `gorm:"column:tags;type:varchar(500);default:''" json:"tags"`                   // 话题标签，逗号分隔
	Images       string       `gorm:"column:images;type:varchar(2000);default:''" json:"images"`              // 图片URL，逗号分隔
	Videos       string       `gorm:"column:videos;type:varchar(2000);default:''" json:"videos"`              // 视频URL，逗号分隔
	ViewCount    int          `gorm:"column:view_count;not null;default:0" json:"view_count"`
	LikeCount    int          `gorm:"column:like_count;not null;default:0" json:"like_count"`
	DislikeCount int          `gorm:"column:dislike_count;not null;default:0" json:"dislike_count"`
	CommentCount int          `gorm:"column:comment_count;not null;default:0" json:"comment_count"`
	IsPinned     bool         `gorm:"column:is_pinned;not null;default:false" json:"is_pinned"`              // 是否置顶
	IsHot        bool         `gorm:"column:is_hot;not null;default:false" json:"is_hot"`                    // 是否热门
	CreatedAt    time.Time    `gorm:"column:created_at;autoCreateTime" json:"created_at"`
	UpdatedAt    time.Time    `gorm:"column:updated_at;autoUpdateTime" json:"updated_at"`
}

func (ForumPost) TableName() string {
	return "forum_posts"
}

// PostWithUser 帖子列表项（联表查询带用户和游戏信息）
type PostWithUser struct {
	ID           int64  `gorm:"column:id" json:"id"`
	GameID       *int64 `gorm:"column:game_id" json:"game_id"`
	UserID       int    `gorm:"column:user_id" json:"user_id"`
	Title        string `gorm:"column:title" json:"title"`
	Content      string `gorm:"column:content" json:"content"`
	Category     string `gorm:"column:category" json:"category"`
	Tags         string `gorm:"column:tags" json:"tags"`
	Images       string `gorm:"column:images" json:"images"`
	Videos       string `gorm:"column:videos" json:"videos"`
	ViewCount    int    `gorm:"column:view_count" json:"view_count"`
	LikeCount    int    `gorm:"column:like_count" json:"like_count"`
	DislikeCount int    `gorm:"column:dislike_count" json:"dislike_count"`
	CommentCount int    `gorm:"column:comment_count" json:"comment_count"`
	IsPinned     bool   `gorm:"column:is_pinned" json:"is_pinned"`
	IsHot        bool   `gorm:"column:is_hot" json:"is_hot"`
	CreatedAt    string `gorm:"column:created_at" json:"created_at"`
	UpdatedAt    string `gorm:"column:updated_at" json:"updated_at"`
	// 联表字段
	Nickname   string `gorm:"column:nickname" json:"nickname"`
	Avatar     string `gorm:"column:avatar" json:"avatar"`
	GameName   string `gorm:"column:game_name" json:"game_name"`
	AppID      int    `gorm:"column:appid" json:"appid"`
	// 当前用户的交互状态（不在SQL中查询，由代码填充）
	UserLiked    bool `gorm:"-" json:"user_liked"`
	UserDisliked bool `gorm:"-" json:"user_disliked"`
}

// ===== 论坛评论 =====

// ForumComment 论坛评论模型（帖子评论和评论回复）
type ForumComment struct {
	ID           int64     `gorm:"primary_key;AUTO_INCREMENT" json:"id"`
	TargetType   string    `gorm:"column:target_type;type:enum('post','review');not null;default:'post'" json:"target_type"` // 评论目标类型
	TargetID     int64     `gorm:"column:target_id;not null;index" json:"target_id"`                                       // 目标ID（帖子ID或评论ID）
	UserID       int       `gorm:"column:user_id;not null;index" json:"user_id"`
	Content      string    `gorm:"column:content;type:text;not null" json:"content"`
	ParentID     int64     `gorm:"column:parent_id;not null;default:0" json:"parent_id"`    // 父评论ID, 0=顶级评论
	LikeCount    int       `gorm:"column:like_count;not null;default:0" json:"like_count"`
	DislikeCount int       `gorm:"column:dislike_count;not null;default:0" json:"dislike_count"`
	ReportCount  int       `gorm:"column:report_count;not null;default:0" json:"report_count"`
	CreatedAt    time.Time `gorm:"column:created_at;autoCreateTime" json:"created_at"`
}

func (ForumComment) TableName() string {
	return "forum_comments"
}

// CommentWithUser 评论列表项（带用户信息）
type CommentWithUser struct {
	ID           int64  `gorm:"column:id" json:"id"`
	TargetType   string `gorm:"column:target_type" json:"target_type"`
	TargetID     int64  `gorm:"column:target_id" json:"target_id"`
	UserID       int    `gorm:"column:user_id" json:"user_id"`
	Content      string `gorm:"column:content" json:"content"`
	ParentID     int64  `gorm:"column:parent_id" json:"parent_id"`
	LikeCount    int    `gorm:"column:like_count" json:"like_count"`
	DislikeCount int    `gorm:"column:dislike_count" json:"dislike_count"`
	ReportCount  int    `gorm:"column:report_count" json:"report_count"`
	CreatedAt    string `gorm:"column:created_at" json:"created_at"`
	// 联表字段
	Nickname   string `gorm:"column:nickname" json:"nickname"`
	Avatar     string `gorm:"column:avatar" json:"avatar"`
	// 当前用户的交互状态
	UserLiked    bool `gorm:"-" json:"user_liked"`
	UserDisliked bool `gorm:"-" json:"user_disliked"`
}

// ===== 游戏多维评分 =====

// GameRating 游戏多维评分模型
type GameRating struct {
	ID                int64     `gorm:"primary_key;AUTO_INCREMENT" json:"id"`
	GameID            int64     `gorm:"column:game_id;not null;uniqueIndex:uk_user_game_rating" json:"game_id"`
	UserID            int       `gorm:"column:user_id;not null;uniqueIndex:uk_user_game_rating" json:"user_id"`
	StoryRating       int       `gorm:"column:story_rating;not null;default:0" json:"story_rating"`             // 剧情评分 1-5
	GraphicsRating    int       `gorm:"column:graphics_rating;not null;default:0" json:"graphics_rating"`       // 画面评分 1-5
	GameplayRating    int       `gorm:"column:gameplay_rating;not null;default:0" json:"gameplay_rating"`       // 玩法评分 1-5
	OptimizationRating int      `gorm:"column:optimization_rating;not null;default:0" json:"optimization_rating"` // 优化评分 1-5
	CreatedAt         time.Time `gorm:"column:created_at;autoCreateTime" json:"created_at"`
	UpdatedAt         time.Time `gorm:"column:updated_at;autoUpdateTime" json:"updated_at"`
}

func (GameRating) TableName() string {
	return "game_ratings"
}

// GameRatingStats 游戏评分统计
type GameRatingStats struct {
	GameID              int64   `json:"game_id"`
	TotalRatings        int     `json:"total_ratings"`
	AvgStory            float64 `json:"avg_story"`
	AvgGraphics         float64 `json:"avg_graphics"`
	AvgGameplay         float64 `json:"avg_gameplay"`
	AvgOptimization     float64 `json:"avg_optimization"`
	AvgOverall          float64 `json:"avg_overall"`
	StoryDistribution   string  `json:"story_distribution"`   // JSON: {"1":5,"2":10,"3":20,"4":30,"5":35}
	GraphicsDistribution string  `json:"graphics_distribution"`
	GameplayDistribution string  `json:"gameplay_distribution"`
	OptimizationDistribution string `json:"optimization_distribution"`
}

// ===== 用户互动 =====

// InteractionAction 互动类型
type InteractionAction string

const (
	ActionLike    InteractionAction = "like"
	ActionDislike InteractionAction = "dislike"
	ActionReport  InteractionAction = "report"
)

// UserInteraction 用户互动记录
type UserInteraction struct {
	ID         int64             `gorm:"primary_key;AUTO_INCREMENT" json:"id"`
	UserID     int               `gorm:"column:user_id;not null;uniqueIndex:uk_user_interaction" json:"user_id"`
	TargetType string            `gorm:"column:target_type;type:enum('post','comment','review');not null;uniqueIndex:uk_user_interaction" json:"target_type"`
	TargetID   int64             `gorm:"column:target_id;not null;uniqueIndex:uk_user_interaction" json:"target_id"`
	Action     InteractionAction `gorm:"column:action;type:enum('like','dislike','report');not null;uniqueIndex:uk_user_interaction" json:"action"`
	CreatedAt  time.Time         `gorm:"column:created_at;autoCreateTime" json:"created_at"`
}

func (UserInteraction) TableName() string {
	return "user_interactions"
}

// ===== 游戏详情页额外信息 =====

// GameDetailInfo 游戏详情页完整信息
type GameDetailInfo struct {
	ID              int64   `json:"id"`
	AppID           int     `json:"appid"`
	Name            string  `json:"name"`
	ReleaseYear     int     `json:"release_year"`
	ReleaseDate     string  `json:"release_date"`
	Price           float64 `json:"price"`
	Recommendations int     `json:"recommendations"`
	IsFree          int     `json:"is_free"`
	// 评分统计
	ReviewCount int     `json:"review_count"`
	AvgRating   float64 `json:"avg_rating"`
	// 多维评分统计
	RatingStats *GameRatingStats `json:"rating_stats,omitempty"`
}

// HotGame 热门游戏榜单项
type HotGame struct {
	ID              int64   `gorm:"column:id" json:"id"`
	AppID           int     `gorm:"column:appid" json:"appid"`
	Name            string  `gorm:"column:name" json:"name"`
	Price           float64 `gorm:"column:price" json:"price"`
	IsFree          int     `gorm:"column:is_free" json:"is_free"`
	Recommendations int     `gorm:"column:recommendations" json:"recommendations"`
	ReleaseYear     int     `gorm:"column:release_year" json:"release_year"`
	ReviewCount     int     `gorm:"column:review_count" json:"review_count"`
	AvgRating       float64 `gorm:"column:avg_rating" json:"avg_rating"`
}

// ActiveUser 活跃用户
type ActiveUser struct {
	ID           int    `json:"id"`
	Nickname     string `json:"nickname"`
	Avatar       string `json:"avatar"`
	PostCount    int    `json:"post_count"`
	CommentCount int    `json:"comment_count"`
}
