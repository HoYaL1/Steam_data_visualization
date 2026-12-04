package handler

import (
	DataBase "Steam/DataBase/gorm"
	"strconv"

	"github.com/gin-gonic/gin"
	"net/http"
)

// CreateReviewHandler 创建或更新评论
func CreateReviewHandler(ctx *gin.Context) {
	userID := getUserID(ctx)
	if userID == 0 {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "用户未登录"})
		return
	}

	gameIDStr := ctx.PostForm("game_id")
	gameID, err := strconv.ParseInt(gameIDStr, 10, 64)
	if err != nil || gameID <= 0 {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "游戏ID格式错误"})
		return
	}

	ratingStr := ctx.PostForm("rating")
	rating, err := strconv.Atoi(ratingStr)
	if err != nil || rating < 1 || rating > 5 {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "评分必须在1-5之间"})
		return
	}

	commentText := ctx.PostForm("comment_text")
	if commentText == "" {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "评论内容不能为空"})
		return
	}

	review, err := DataBase.CreateOrUpdateReview(userID, gameID, rating, commentText)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	ctx.JSON(http.StatusOK, gin.H{
		"msg":    "评论成功",
		"review": review,
	})
}

// DeleteReviewHandler 删除评论（管理员或评论作者）
func DeleteReviewHandler(ctx *gin.Context) {
	userID := getUserID(ctx)
	if userID == 0 {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "用户未登录"})
		return
	}

	userRole := ctx.GetString("userRole")

	reviewIDStr := ctx.Param("id")
	reviewID, err := strconv.ParseInt(reviewIDStr, 10, 64)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "评论ID格式错误"})
		return
	}

	if err := DataBase.DeleteReview(reviewID, userID, userRole); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	ctx.JSON(http.StatusOK, gin.H{"msg": "删除成功"})
}

// GetReviewListHandler 获取评论列表（支持分页和按游戏筛选）
func GetReviewListHandler(ctx *gin.Context) {
	var gameID int64 = 0
	if gid := ctx.Query("game_id"); gid != "" {
		if parsed, err := strconv.ParseInt(gid, 10, 64); err == nil {
			gameID = parsed
		}
	}

	page, _ := strconv.Atoi(ctx.DefaultQuery("page", "1"))
	pageSize, _ := strconv.Atoi(ctx.DefaultQuery("page_size", "10"))
	if page < 1 {
		page = 1
	}
	if pageSize < 1 || pageSize > 50 {
		pageSize = 10
	}

	reviews, total, err := DataBase.GetReviewList(gameID, page, pageSize)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	ctx.JSON(http.StatusOK, gin.H{
		"reviews": reviews,
		"total":   total,
		"page":    page,
		"page_size": pageSize,
	})
}

// GetGameReviewStatsHandler 获取游戏评论统计
func GetGameReviewStatsHandler(ctx *gin.Context) {
	gameIDStr := ctx.Param("game_id")
	gameID, err := strconv.ParseInt(gameIDStr, 10, 64)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "游戏ID格式错误"})
		return
	}

	stats, err := DataBase.GetGameReviewStats(gameID)
	if err != nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": err.Error()})
		return
	}

	ctx.JSON(http.StatusOK, gin.H{"stats": stats})
}

// GetUserReviewForGameHandler 获取当前用户对某游戏的评论
func GetUserReviewForGameHandler(ctx *gin.Context) {
	userID := getUserID(ctx)
	if userID == 0 {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "用户未登录"})
		return
	}

	gameIDStr := ctx.Param("game_id")
	gameID, err := strconv.ParseInt(gameIDStr, 10, 64)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "游戏ID格式错误"})
		return
	}

	review, err := DataBase.GetUserReviewForGame(userID, gameID)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	ctx.JSON(http.StatusOK, gin.H{"review": review})
}
