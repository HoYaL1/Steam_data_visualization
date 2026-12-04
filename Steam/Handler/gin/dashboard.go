package handler

import (
	DataBase "Steam/DataBase/gorm"
	"github.com/gin-gonic/gin"
	"net/http"
)

func Top10Handler(ctx *gin.Context) { //宏观市场页面 Top 10
	games, err := DataBase.GetTop10Games()
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	ctx.JSON(http.StatusOK, gin.H{"list": games})
}

func MarketTrendsHandler(ctx *gin.Context) { //宏观市场页面 游戏发布年度趋势
	trends, err := DataBase.GetAnnualTrends()
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	ctx.JSON(http.StatusOK, gin.H{"list": trends})
}

func MarketClusterHandler(ctx *gin.Context) {
	clusters, err := DataBase.GetMarketClusters()
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	ctx.JSON(http.StatusOK, gin.H{"list": clusters})
}

func GenreOverviewHandler(ctx *gin.Context) {
	genres, err := DataBase.GetGenreOverview()
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	ctx.JSON(http.StatusOK, gin.H{"list": genres})
}

func GenreClusterHandler(ctx *gin.Context) {
	clusters, err := DataBase.GetGenreClusters() // 游戏类型页面上部九张图
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	ctx.JSON(http.StatusOK, gin.H{"list": clusters})
}

func MonthlyStatsHandler(ctx *gin.Context) { //宏观市场页面 月度图
	stats, err := DataBase.GetMonthlyStats()
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	ctx.JSON(http.StatusOK, gin.H{"list": stats})
}

func ClusterScatterHandler(ctx *gin.Context) {
	points, err := DataBase.GetClusterScatter()
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	ctx.JSON(http.StatusOK, gin.H{"list": points})
}

func GenreAnnualTrendsHandler(ctx *gin.Context) {
	trends, err := DataBase.GetGenreAnnualTrends()
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	ctx.JSON(http.StatusOK, gin.H{"list": trends})
}

func GenreAggregateStatsHandler(ctx *gin.Context) {
	stats, err := DataBase.GetGenreAggregateStats() //游戏类型组合页面 各类型平均推荐指数/平均价格 /趋势预测页面的实际数量的图都是这个函数
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	ctx.JSON(http.StatusOK, gin.H{"list": stats})
}

func GenreCombinationsHandler(ctx *gin.Context) {
	combos, err := DataBase.GetGenreCombinations() //游戏类型类型组合 类型关联
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	ctx.JSON(http.StatusOK, gin.H{"list": combos})
}
