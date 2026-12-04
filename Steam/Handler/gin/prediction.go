package handler

import (
	DataBase "Steam/DataBase/gorm"
	"github.com/gin-gonic/gin"
	"net/http"
)

// PredictionTrendsHandler 全局趋势预测
// GET /api/prediction/trends?model=LinearRegression
func PredictionTrendsHandler(ctx *gin.Context) {
	modelName := ctx.DefaultQuery("model", "LinearRegression")
	results, err := DataBase.GetGlobalPredictionTrends(modelName)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	ctx.JSON(http.StatusOK, gin.H{"list": results})
}

// GenrePredictionTrendsHandler 类型级别趋势预测
// GET /api/prediction/genre-trends?model=LinearRegression
func GenrePredictionTrendsHandler(ctx *gin.Context) {
	modelName := ctx.DefaultQuery("model", "LinearRegression")
	results, err := DataBase.GetGenrePredictionTrends(modelName)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	ctx.JSON(http.StatusOK, gin.H{"list": results})
}

// PredictionModelsHandler 模型对比评估指标
// GET /api/prediction/models?metric=
func PredictionModelsHandler(ctx *gin.Context) {
	metric := ctx.Query("metric")
	metrics, err := DataBase.GetPredictionModelMetrics(metric)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	ctx.JSON(http.StatusOK, gin.H{"list": metrics})
}

// PredictionInsightsHandler 预测驱动的市场洞察
// GET /api/prediction/insights
func PredictionInsightsHandler(ctx *gin.Context) {
	insights, err := DataBase.GetPredictionInsights()
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	ctx.JSON(http.StatusOK, gin.H{"list": insights})
}
