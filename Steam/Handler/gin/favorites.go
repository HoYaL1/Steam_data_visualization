package handler

import (
	DataBase "Steam/DataBase/gorm"
	"Steam/DataBase/model"
	"github.com/gin-gonic/gin"
	"net/http"
	"strconv"
)

func AddFavoriteHandler(ctx *gin.Context) {
	userID := getUserID(ctx)
	if userID == 0 {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "用户未登录"})
		return
	}

	// 前端直接传 game_id（steam_games表的自增主键）
	gameIDStr := ctx.PostForm("game_id")
	gameID, err := strconv.ParseInt(gameIDStr, 10, 64)
	if err != nil || gameID <= 0 {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "游戏ID格式错误"})
		return
	}

	// 验证游戏是否存在
	if _, err := DataBase.GetGameByID(gameID); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "游戏不存在"})
		return
	}

	_, err = DataBase.AddFavorite(userID, gameID)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	ctx.JSON(http.StatusOK, gin.H{"msg": "收藏成功"})
}

func RemoveFavoriteHandler(ctx *gin.Context) {
	userID := getUserID(ctx)
	if userID == 0 {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "用户未登录"})
		return
	}

	favIDStr := ctx.Param("id")

	favID, err := strconv.ParseInt(favIDStr, 10, 64)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "收藏ID格式错误"})
		return
	}

	err = DataBase.RemoveFavoriteByID(userID, favID)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	ctx.JSON(http.StatusOK, gin.H{"msg": "移除成功"})
}

func RemoveFavoriteByGameHandler(ctx *gin.Context) {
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

	err = DataBase.RemoveFavorite(userID, gameID)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	ctx.JSON(http.StatusOK, gin.H{"msg": "移除成功"})
}

func GetFavoriteListHandler(ctx *gin.Context) {
	userID := getUserID(ctx)
	if userID == 0 {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "用户未登录"})
		return
	}
	// 默认分页参数
	page := 1
	pageSize := 100

	favorites, _, err := DataBase.GetFavoriteList(userID, page, pageSize)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	ctx.JSON(http.StatusOK, gin.H{"favorites": favorites})
}

func GetFavoriteStatsHandler(ctx *gin.Context) {
	userID := getUserID(ctx)
	if userID == 0 {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "用户未登录"})
		return
	}
	stats, err := DataBase.GetFavoriteStats(userID)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	ctx.JSON(http.StatusOK, gin.H{"stats": stats})
}

func CheckFavoriteHandler(ctx *gin.Context) {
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

	isFavorited := DataBase.IsFavorited(userID, gameID)
	ctx.JSON(http.StatusOK, gin.H{"is_favorited": isFavorited})
}

// GetRecommendationsHandler 游戏推荐接口
func GetRecommendationsHandler(ctx *gin.Context) {
	userID := getUserID(ctx)
	if userID == 0 {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "用户未登录"})
		return
	}

	recommendations, err := DataBase.GetRecommendedGames(userID, 3)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	if recommendations == nil {
		recommendations = []model.RecommendedGame{}
	}
	ctx.JSON(http.StatusOK, gin.H{"recommendations": recommendations})
}

// getUserID 从JWT中间件设置的上下文中获取用户ID
func getUserID(ctx *gin.Context) int {
	userIDStr := ctx.GetString("userID")
	if userIDStr == "" {
		return 0
	}
	userID, err := strconv.Atoi(userIDStr)
	if err != nil {
		return 0
	}
	return userID
}
