package handler

import (
	DataBase "Steam/DataBase/gorm"
	"github.com/gin-gonic/gin"
	"net/http"
	"strconv"
)

// SearchGamesHandler 游戏搜索接口（公开，需登录）
func SearchGamesHandler(ctx *gin.Context) {
	keyword := ctx.Query("name")
	if keyword == "" {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "请输入搜索关键词"})
		return
	}

	page, _ := strconv.Atoi(ctx.DefaultQuery("page", "1"))
	pageSize, _ := strconv.Atoi(ctx.DefaultQuery("page_size", "10"))
	if page < 1 {
		page = 1
	}
	if pageSize < 1 || pageSize > 50 {
		pageSize = 10
	}

	list, total, err := DataBase.SearchGames(keyword, page, pageSize)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	ctx.JSON(http.StatusOK, gin.H{
		"list":      list,
		"total":     total,
		"page":      page,
		"page_size": pageSize,
	})
}
