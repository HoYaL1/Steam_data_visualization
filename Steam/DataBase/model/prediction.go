package model

// PredictionResult 趋势预测结果
type PredictionResult struct {
	ID              int64   `gorm:"column:id" json:"id"`
	ModelName       string  `gorm:"column:model_name" json:"model_name"`
	TargetMetric    string  `gorm:"column:target_metric" json:"target_metric"`
	Genre           *string `gorm:"column:genre" json:"genre"`
	PredictYear     int     `gorm:"column:predict_year" json:"predict_year"`
	PredictedValue  float64 `gorm:"column:predicted_value" json:"predicted_value"`
	LowerBound      *float64 `gorm:"column:lower_bound" json:"lower_bound"`
	UpperBound      *float64 `gorm:"column:upper_bound" json:"upper_bound"`
	Confidence      *float64 `gorm:"column:confidence" json:"confidence"`
	IsHistory       int     `gorm:"column:is_history" json:"is_history"`
}

// PredictionModelMetric 预测模型评估指标
type PredictionModelMetric struct {
	ID           int64   `gorm:"column:id" json:"id"`
	ModelName    string  `gorm:"column:model_name" json:"model_name"`
	TargetMetric string  `gorm:"column:target_metric" json:"target_metric"`
	Genre        *string `gorm:"column:genre" json:"genre"`
	MAPE         *float64 `gorm:"column:mape" json:"mape"`
	RMSE         *float64 `gorm:"column:rmse" json:"rmse"`
	MAE          *float64 `gorm:"column:mae" json:"mae"`
	R2Score      *float64 `gorm:"column:r2_score" json:"r2_score"`
	TrainRange   *string `gorm:"column:train_range" json:"train_range"`
	TestRange    *string `gorm:"column:test_range" json:"test_range"`
}

// MarketInsight 预测驱动的市场洞察
type MarketInsight struct {
	Metric       string  `json:"metric"`
	Genre        string  `json:"genre"`
	Description  string  `json:"description"`
	Trend        string  `json:"trend"`        // "up" / "down" / "stable"
	Confidence   float64 `json:"confidence"`
	CurrentVal   float64 `json:"current_val"`
	PredictedVal float64 `json:"predicted_val"`
	ChangePct    float64 `json:"change_pct"`
}
