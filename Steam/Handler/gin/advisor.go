package handler

import (
	DataBase "Steam/DataBase/gorm"
	"Steam/DataBase/model"
	"github.com/gin-gonic/gin"
	"net/http"
)

// AdvisorAnalyzeHandler AI游戏开发顾问分析
// POST /api/advisor/analyze
func AdvisorAnalyzeHandler(ctx *gin.Context) {
	var req model.AdvisorRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "请求参数错误: " + err.Error()})
		return
	}

	// 参数校验
	if req.PrimaryGenre == "" {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "主类型不能为空"})
		return
	}
	if req.PlanYear < 2024 || req.PlanYear > 2030 {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "计划发布年份需在2024-2030之间"})
		return
	}
	if req.PlanMonth < 0 || req.PlanMonth > 12 {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "计划发布月份需在1-12之间"})
		return
	}

	report, err := DataBase.AnalyzeGamePlan(req)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "分析失败: " + err.Error()})
		return
	}

	ctx.JSON(http.StatusOK, gin.H{"report": report})
}

// AdvisorGenresHandler 获取可选类型列表
// GET /api/advisor/genres
func AdvisorGenresHandler(ctx *gin.Context) {
	genres, err := DataBase.GetAdvisorGenres()
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	ctx.JSON(http.StatusOK, gin.H{"list": genres})
}
