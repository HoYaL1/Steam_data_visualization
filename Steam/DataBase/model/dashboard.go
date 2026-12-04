package model

// TopGame Top推荐游戏
type TopGame struct {
	ID              int64   `gorm:"column:id" json:"id"`
	AppID           int     `gorm:"column:appid" json:"appid"`
	Name            string  `gorm:"column:name" json:"name"`
	Price           float64 `gorm:"column:price" json:"price"`
	IsFree          int     `gorm:"column:is_free" json:"is_free"`
	Recommendations int     `gorm:"column:recommendations" json:"recommendations"`
	ReleaseYear     int     `gorm:"column:release_year" json:"release_year"`
	CoverURL        string  `json:"cover_url"` // Steam CDN封面图URL
}

// AnnualTrend 年度趋势数据
type AnnualTrend struct {
	Year             int     `gorm:"column:release_year" json:"year"`
	TotalGames       int     `gorm:"column:total_games" json:"total_games"`
	FreeGames        int     `gorm:"column:free_games" json:"free_games"`
	PaidGames        int     `gorm:"column:paid_games" json:"paid_games"`
	FreeRatio        float64 `gorm:"column:free_ratio" json:"free_ratio"`
	AvgPrice         float64 `gorm:"column:avg_price" json:"avg_price"`
	AvgRecommendations float64 `gorm:"column:avg_recommendations" json:"avg_recommendations"`
}

// MarketCluster 游戏市场聚类
type MarketCluster struct {
	ClusterID         int     `gorm:"column:cluster_id" json:"cluster_id"`
	ClusterName       string  `gorm:"column:cluster_name" json:"cluster_name"`
	AvgPrice          float64 `gorm:"column:avg_price" json:"avg_price"`
	AvgRecommendations float64 `gorm:"column:avg_recommendations" json:"avg_recommendations"`
	AvgReleaseYear    float64 `gorm:"column:avg_release_year" json:"avg_release_year"`
	FreeRatio         float64 `gorm:"column:free_ratio" json:"free_ratio"`
}

// GenreOverview 类型总体分布
type GenreOverview struct {
	GenreName  string  `gorm:"column:genre_name" json:"genre_name"`
	GameCount  int     `gorm:"column:game_count" json:"game_count"`
	Percentage float64 `gorm:"column:percentage" json:"percentage"`
}

// GenreStat 类型统计
type GenreStat struct {
	Genre      string `gorm:"column:genre" json:"genre"`
	GenreCount int    `gorm:"column:genre_count" json:"genre_count"`
}

// MonthlyStats 月度发布统计
 type MonthlyStats struct {
 	Year  int `json:"year"`
 	Month int `json:"month"`
 	Count int `json:"count"`
 }

// GenreAnnualTrend 类型年度趋势数据
type GenreAnnualTrend struct {
	Genre              string  `json:"genre"`
	Year               int     `json:"year"`
	GameCount          int     `json:"game_count"`
	AvgPrice           float64 `json:"avg_price"`
	AvgRecommendations float64 `json:"avg_recommendations"`
}

// GenreAggregateStats 类型聚合统计
type GenreAggregateStats struct {
	Genre              string  `json:"genre"`
	GameCount          int     `json:"game_count"`
	AvgPrice           float64 `json:"avg_price"`
	AvgRecommendations float64 `json:"avg_recommendations"`
}

// GenreCombination 类型组合关联
type GenreCombination struct {
	Source string `json:"source"`
	Target string `json:"target"`
	Value  int    `json:"value"`
}

// ClusterScatterPoint 聚类散点图数据
type ClusterScatterPoint struct {
	AppID     int     `json:"appid"`
	ClusterID int     `json:"cluster_id"`
	CoordX    float64 `json:"coord_x"`
	CoordY    float64 `json:"coord_y"`
}

// GenreCluster 游戏类型聚类
type GenreCluster struct {
	ClusterID         int     `gorm:"column:cluster_id" json:"cluster_id"`
	ClusterName       string  `gorm:"column:cluster_name" json:"cluster_name"`
	Top1Genre         string  `gorm:"column:top1_genre" json:"top1_genre"`
	Top1Ratio         float64 `gorm:"column:top1_ratio" json:"top1_ratio"`
	Top2Genre         string  `gorm:"column:top2_genre" json:"top2_genre"`
	Top2Ratio         float64 `gorm:"column:top2_ratio" json:"top2_ratio"`
	Top3Genre         string  `gorm:"column:top3_genre" json:"top3_genre"`
	Top3Ratio         float64 `gorm:"column:top3_ratio" json:"top3_ratio"`
	OtherRatio        float64 `gorm:"column:other_ratio" json:"other_ratio"`
	RepresentativeGame string `gorm:"column:representative_game" json:"representative_game"`
	ImgPath           string  `gorm:"column:img_path" json:"img_path"`
}
