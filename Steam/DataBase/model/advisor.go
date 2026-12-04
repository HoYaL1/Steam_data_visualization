package model

// AdvisorRequest AI顾问分析请求
type AdvisorRequest struct {
	GameName    string  `json:"game_name" binding:"-"`
	PrimaryGenre string `json:"primary_genre" binding:"required"`
	SubGenres   string `json:"sub_genres"`     // 逗号分隔
	TargetPrice float64 `json:"target_price" binding:"-"`
	IsFree      int     `json:"is_free"`        // 0=付费 1=免费
	PlanYear    int     `json:"plan_year" binding:"required"`
	PlanMonth   int     `json:"plan_month"`     // 1-12, 0=未指定
	DevScale    string  `json:"dev_scale"`      // indie/small/medium/aaa
}

// AdvisorReport AI顾问完整分析报告
type AdvisorReport struct {
	// 输入信息回显
	PrimaryGenre string  `json:"primary_genre"`
	SubGenres    string  `json:"sub_genres"`
	TargetPrice  float64 `json:"target_price"`
	IsFree       int     `json:"is_free"`
	PlanYear     int     `json:"plan_year"`
	PlanMonth    int     `json:"plan_month"`
	DevScale     string  `json:"dev_scale"`

	// 维度1: 成功概率评估
	SuccessScore  float64 `json:"success_score"`   // 0-100
	SuccessLevel  string  `json:"success_level"`   // 高/中/低
	MatchedCluster string `json:"matched_cluster"` // 匹配的市场聚类名称
	SuccessDetail string  `json:"success_detail"`  // 文字说明

	// 维度2: 定价策略建议
	PriceAdvice PriceAdvice `json:"price_advice"`

	// 维度3: 类型组合推荐
	GenreAdvice GenreAdvice `json:"genre_advice"`

	// 维度4: 发布时机建议
	TimingAdvice TimingAdvice `json:"timing_advice"`

	// 维度5: 竞品格局分析
	CompetitorAdvice CompetitorAdvice `json:"competitor_advice"`

	// 维度6: 风险评估
	RiskAdvice RiskAdvice `json:"risk_advice"`

	// 维度7: ROI预测
	RoiAdvice RoiAdvice `json:"roi_advice"`

	// 综合建议
	Summary string `json:"summary"`
}

// PriceAdvice 定价策略建议
type PriceAdvice struct {
	RecommendedMin   float64 `json:"recommended_min"`    // 推荐最低价
	RecommendedMax   float64 `json:"recommended_max"`    // 推荐最高价
	OptimalPrice     float64 `json:"optimal_price"`      // 最优定价点
	SameGenreAvg     float64 `json:"same_genre_avg"`     // 同类型均价
	SameGenreMedian  float64 `json:"same_genre_median"`  // 同类型中位价
	PriceHeatmap     []PriceHeatmapItem `json:"price_heatmap"` // 价格-热度分桶
	Detail           string  `json:"detail"`
}

// PriceHeatmapItem 价格-热度分桶数据
type PriceHeatmapItem struct {
	PriceBucket string  `json:"price_bucket"`
	AvgRec      float64 `json:"avg_rec"`
	GameCount   int     `json:"game_count"`
}

// GenreComboItem 类型组合推荐项
type GenreComboItem struct {
	Combo       string  `json:"combo"`        // 类型组合名
	AvgRec      float64 `json:"avg_rec"`      // 平均推荐数
	GameCount   int     `json:"game_count"`   // 组合游戏数
	RecentCount int     `json:"recent_count"` // 近2年组合数
	IsBlueOcean bool    `json:"is_blue_ocean"` // 是否蓝海
	Saturation  float64 `json:"saturation"`   // 饱和度
}

// GenreAdvice 类型组合建议
type GenreAdvice struct {
	TopCombos    []GenreComboItem `json:"top_combos"`
	BlueOcean    []GenreComboItem `json:"blue_ocean"`    // 蓝海组合
	RedOcean     []GenreComboItem `json:"red_ocean"`     // 红海警告
	Detail       string           `json:"detail"`
}

// MonthScore 月度评分项
type MonthScore struct {
	Month          int     `json:"month"`
	GameCount      int     `json:"game_count"`       // 该月总发布量
	SameGenreCount int     `json:"same_genre_count"` // 同类型发布量
	AvgRec         float64 `json:"avg_rec"`          // 同类型平均推荐
	CompetitionIdx float64 `json:"competition_idx"`  // 竞争指数(越低越好)
	Score          float64 `json:"score"`            // 综合得分
}

// TimingAdvice 发布时机建议
type TimingAdvice struct {
	BestMonths   []MonthScore `json:"best_months"`   // 推荐月份Top3
	AllMonths    []MonthScore `json:"all_months"`     // 全部12月
	Detail       string       `json:"detail"`
}

// CompetitorGame 竞品游戏
type CompetitorGame struct {
	AppID           int     `json:"appid"`
	Name            string  `json:"name"`
	Price           float64 `json:"price"`
	Recommendations int     `json:"recommendations"`
	ReleaseYear     int     `json:"release_year"`
	ClusterID       int     `json:"cluster_id"`
	Distance        float64 `json:"distance"` // 与输入的相似度距离
}

// CompetitorAdvice 竞品分析
type CompetitorAdvice struct {
	TopCompetitors   []CompetitorGame `json:"top_competitors"`
	MarketDensity    float64          `json:"market_density"`    // 市场密度(0-1)
	MarketPosition   string           `json:"market_position"`   // 稀缺/适中/拥挤
	Detail           string           `json:"detail"`
}

// RiskItem 风险项
type RiskItem struct {
	Name        string  `json:"name"`
	Score       float64 `json:"score"`       // 0-100, 越高风险越大
	Level       string  `json:"level"`       // 低/中/高
	Description string  `json:"description"`
}

// RiskAdvice 风险评估
type RiskAdvice struct {
	Items      []RiskItem `json:"items"`
	TotalRisk  float64    `json:"total_risk"` // 综合风险0-100
	RiskLevel  string     `json:"risk_level"` // 低/中/高
	Detail     string     `json:"detail"`
}

// RoiAdvice ROI预测
type RoiAdvice struct {
	ConservativeRec int64   `json:"conservative_rec"`  // 保守估计推荐数(P25)
	BaseRec         int64   `json:"base_rec"`          // 基准估计推荐数(P50)
	OptimisticRec   int64   `json:"optimistic_rec"`    // 乐观估计推荐数(P75)
	ConservativeRev float64 `json:"conservative_rev"` // 保守收入估算
	BaseRev         float64 `json:"base_rev"`         // 基准收入估算
	OptimisticRev   float64 `json:"optimistic_rev"`   // 乐观收入估算
	PaybackMonths   int     `json:"payback_months"`   // 预计回本周期(月)
	Detail          string  `json:"detail"`
}

// AdvisorGenreOption 可选类型项
type AdvisorGenreOption struct {
	ID   int    `json:"id"`
	Name string `json:"name"`
}
