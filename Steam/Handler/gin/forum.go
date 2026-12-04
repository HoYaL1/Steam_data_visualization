package handler

import (
	DataBase "Steam/DataBase/gorm"
	"fmt"
	"math/rand"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"net/http"
)

// ========== 帖子接口 ==========

// CreatePostHandler 创建帖子
func CreatePostHandler(ctx *gin.Context) {
	userID := getUserID(ctx)
	if userID == 0 {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "用户未登录"})
		return
	}

	title := ctx.PostForm("title")
	content := ctx.PostForm("content")
	category := ctx.PostForm("category")
	tags := ctx.PostForm("tags")

	// 游戏ID可选
	var gameID *int64
	if gidStr := ctx.PostForm("game_id"); gidStr != "" {
		gid, err := strconv.ParseInt(gidStr, 10, 64)
		if err != nil || gid <= 0 {
			ctx.JSON(http.StatusBadRequest, gin.H{"error": "游戏ID格式错误"})
			return
		}
		gameID = &gid
	}

	// 处理图片上传（最多9张）
	imageURLs, err := saveUploadedFiles(ctx, "images", "forum", 9, 5*1024*1024,
		map[string]bool{".jpg": true, ".jpeg": true, ".png": true, ".gif": true, ".webp": true})
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// 处理视频上传（最多1个）
	videoURLs, err := saveUploadedFiles(ctx, "videos", "forum", 1, 100*1024*1024,
		map[string]bool{".mp4": true, ".webm": true, ".mov": true, ".avi": true})
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	images := strings.Join(imageURLs, ",")
	videos := strings.Join(videoURLs, ",")

	post, err := DataBase.CreatePost(userID, gameID, title, content, category, tags, images, videos)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	ctx.JSON(http.StatusOK, gin.H{
		"msg":  "发帖成功",
		"post": post,
	})
}

// UpdatePostHandler 更新帖子
func UpdatePostHandler(ctx *gin.Context) {
	userID := getUserID(ctx)
	if userID == 0 {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "用户未登录"})
		return
	}
	userRole := ctx.GetString("userRole")

	postIDStr := ctx.Param("id")
	postID, err := strconv.ParseInt(postIDStr, 10, 64)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "帖子ID格式错误"})
		return
	}

	title := ctx.PostForm("title")
	content := ctx.PostForm("content")
	category := ctx.PostForm("category")
	tags := ctx.PostForm("tags")

	// 处理图片上传
	imageURLs, err := saveUploadedFiles(ctx, "images", "forum", 9, 5*1024*1024,
		map[string]bool{".jpg": true, ".jpeg": true, ".png": true, ".gif": true, ".webp": true})
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// 处理视频上传
	videoURLs, err := saveUploadedFiles(ctx, "videos", "forum", 1, 100*1024*1024,
		map[string]bool{".mp4": true, ".webm": true, ".mov": true, ".avi": true})
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// 保留已有媒体：前端可传 existing_images / existing_videos 表示保留的旧URL
	existingImages := ctx.PostForm("existing_images")
	existingVideos := ctx.PostForm("existing_videos")

	var allImages []string
	if existingImages != "" {
		allImages = append(allImages, strings.Split(existingImages, ",")...)
	}
	allImages = append(allImages, imageURLs...)

	var allVideos []string
	if existingVideos != "" {
		allVideos = append(allVideos, strings.Split(existingVideos, ",")...)
	}
	allVideos = append(allVideos, videoURLs...)

	images := strings.Join(allImages, ",")
	videos := strings.Join(allVideos, ",")

	if err := DataBase.UpdatePost(postID, userID, userRole, title, content, category, tags, images, videos); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	ctx.JSON(http.StatusOK, gin.H{"msg": "更新成功"})
}

// DeletePostHandler 删除帖子
func DeletePostHandler(ctx *gin.Context) {
	userID := getUserID(ctx)
	if userID == 0 {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "用户未登录"})
		return
	}
	userRole := ctx.GetString("userRole")

	postIDStr := ctx.Param("id")
	postID, err := strconv.ParseInt(postIDStr, 10, 64)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "帖子ID格式错误"})
		return
	}

	if err := DataBase.DeletePost(postID, userID, userRole); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	ctx.JSON(http.StatusOK, gin.H{"msg": "删除成功"})
}

// GetPostListHandler 获取帖子列表
func GetPostListHandler(ctx *gin.Context) {
	var gameID int64 = 0
	if gid := ctx.Query("game_id"); gid != "" {
		if parsed, err := strconv.ParseInt(gid, 10, 64); err == nil {
			gameID = parsed
		}
	}

	category := ctx.Query("category")
	sort := ctx.DefaultQuery("sort", "latest")

	page, _ := strconv.Atoi(ctx.DefaultQuery("page", "1"))
	pageSize, _ := strconv.Atoi(ctx.DefaultQuery("page_size", "10"))
	if page < 1 {
		page = 1
	}
	if pageSize < 1 || pageSize > 50 {
		pageSize = 10
	}

	posts, total, err := DataBase.GetPostList(gameID, category, sort, page, pageSize)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	// 填充当前用户的互动状态
	userID := getUserID(ctx)
	if userID > 0 && len(posts) > 0 {
		var postIDs []int64
		for _, p := range posts {
			postIDs = append(postIDs, p.ID)
		}
		interactions, _ := DataBase.GetUserInteractions(userID, "post", postIDs)
		for i := range posts {
			if inter, ok := interactions[posts[i].ID]; ok {
				posts[i].UserLiked = inter["like"]
				posts[i].UserDisliked = inter["dislike"]
			}
		}
	}

	ctx.JSON(http.StatusOK, gin.H{
		"posts":     posts,
		"total":     total,
		"page":      page,
		"page_size": pageSize,
	})
}

// GetPostDetailHandler 获取帖子详情
func GetPostDetailHandler(ctx *gin.Context) {
	postIDStr := ctx.Param("id")
	postID, err := strconv.ParseInt(postIDStr, 10, 64)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "帖子ID格式错误"})
		return
	}

	post, err := DataBase.GetPostByID(postID)
	if err != nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": err.Error()})
		return
	}

	ctx.JSON(http.StatusOK, gin.H{"post": post})
}

// ========== 评论接口 ==========

// CreateCommentHandler 创建评论
func CreateCommentHandler(ctx *gin.Context) {
	userID := getUserID(ctx)
	if userID == 0 {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "用户未登录"})
		return
	}

	targetType := ctx.PostForm("target_type") // post / review
	targetIDStr := ctx.PostForm("target_id")
	targetID, err := strconv.ParseInt(targetIDStr, 10, 64)
	if err != nil || targetID <= 0 {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "目标ID格式错误"})
		return
	}

	content := ctx.PostForm("content")
	var parentID int64 = 0
	if pidStr := ctx.PostForm("parent_id"); pidStr != "" {
		parentID, _ = strconv.ParseInt(pidStr, 10, 64)
	}

	comment, err := DataBase.CreateComment(userID, targetType, targetID, content, parentID)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	ctx.JSON(http.StatusOK, gin.H{
		"msg":     "评论成功",
		"comment": comment,
	})
}

// DeleteCommentHandler 删除评论
func DeleteCommentHandler(ctx *gin.Context) {
	userID := getUserID(ctx)
	if userID == 0 {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "用户未登录"})
		return
	}
	userRole := ctx.GetString("userRole")

	commentIDStr := ctx.Param("id")
	commentID, err := strconv.ParseInt(commentIDStr, 10, 64)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "评论ID格式错误"})
		return
	}

	if err := DataBase.DeleteComment(commentID, userID, userRole); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	ctx.JSON(http.StatusOK, gin.H{"msg": "删除成功"})
}

// GetCommentListHandler 获取评论列表
func GetCommentListHandler(ctx *gin.Context) {
	targetType := ctx.DefaultQuery("target_type", "post")
	targetIDStr := ctx.Query("target_id")
	targetID, err := strconv.ParseInt(targetIDStr, 10, 64)
	if err != nil || targetID <= 0 {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "目标ID格式错误"})
		return
	}

	sort := ctx.DefaultQuery("sort", "latest")
	page, _ := strconv.Atoi(ctx.DefaultQuery("page", "1"))
	pageSize, _ := strconv.Atoi(ctx.DefaultQuery("page_size", "20"))
	if page < 1 {
		page = 1
	}
	if pageSize < 1 || pageSize > 100 {
		pageSize = 20
	}

	comments, total, err := DataBase.GetCommentList(targetType, targetID, sort, page, pageSize)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	// 填充当前用户的互动状态
	userID := getUserID(ctx)
	if userID > 0 && len(comments) > 0 {
		var commentIDs []int64
		for _, c := range comments {
			commentIDs = append(commentIDs, c.ID)
		}
		interactions, _ := DataBase.GetUserInteractions(userID, "comment", commentIDs)
		for i := range comments {
			if inter, ok := interactions[comments[i].ID]; ok {
				comments[i].UserLiked = inter["like"]
				comments[i].UserDisliked = inter["dislike"]
			}
		}
	}

	ctx.JSON(http.StatusOK, gin.H{
		"comments":  comments,
		"total":     total,
		"page":      page,
		"page_size": pageSize,
	})
}

// ========== 多维评分接口 ==========

// CreateRatingHandler 创建/更新多维评分
func CreateRatingHandler(ctx *gin.Context) {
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

	story, _ := strconv.Atoi(ctx.PostForm("story_rating"))
	graphics, _ := strconv.Atoi(ctx.PostForm("graphics_rating"))
	gameplay, _ := strconv.Atoi(ctx.PostForm("gameplay_rating"))
	optimization, _ := strconv.Atoi(ctx.PostForm("optimization_rating"))

	rating, err := DataBase.CreateOrUpdateRating(userID, gameID, story, graphics, gameplay, optimization)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	ctx.JSON(http.StatusOK, gin.H{
		"msg":    "评分成功",
		"rating": rating,
	})
}

// GetGameRatingStatsHandler 获取游戏多维评分统计
func GetGameRatingStatsHandler(ctx *gin.Context) {
	gameIDStr := ctx.Param("game_id")
	gameID, err := strconv.ParseInt(gameIDStr, 10, 64)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "游戏ID格式错误"})
		return
	}

	stats, err := DataBase.GetGameRatingStats(gameID)
	if err != nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": err.Error()})
		return
	}

	ctx.JSON(http.StatusOK, gin.H{"stats": stats})
}

// GetUserRatingForGameHandler 获取当前用户对某游戏的多维评分
func GetUserRatingForGameHandler(ctx *gin.Context) {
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

	rating, err := DataBase.GetUserRatingForGame(userID, gameID)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	ctx.JSON(http.StatusOK, gin.H{"rating": rating})
}

// ========== 互动接口 ==========

// ToggleInteractionHandler 切换用户互动
func ToggleInteractionHandler(ctx *gin.Context) {
	userID := getUserID(ctx)
	if userID == 0 {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "用户未登录"})
		return
	}

	targetType := ctx.PostForm("target_type") // post / comment / review
	targetIDStr := ctx.PostForm("target_id")
	targetID, err := strconv.ParseInt(targetIDStr, 10, 64)
	if err != nil || targetID <= 0 {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "目标ID格式错误"})
		return
	}

	action := ctx.PostForm("action") // like / dislike / report
	if action != "like" && action != "dislike" && action != "report" {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "无效的操作类型"})
		return
	}

	result, err := DataBase.ToggleInteraction(userID, targetType, targetID, action)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	ctx.JSON(http.StatusOK, gin.H{
		"msg":    "操作成功",
		"result": result,
	})
}

// ========== 侧边栏和游戏详情接口 ==========

// GetHotGamesHandler 获取热门游戏榜单
func GetHotGamesHandler(ctx *gin.Context) {
	limit, _ := strconv.Atoi(ctx.DefaultQuery("limit", "10"))
	if limit < 1 || limit > 50 {
		limit = 10
	}

	games, err := DataBase.GetHotGames(limit)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	ctx.JSON(http.StatusOK, gin.H{"games": games})
}

// GetActiveUsersHandler 获取活跃用户排行
func GetActiveUsersHandler(ctx *gin.Context) {
	limit, _ := strconv.Atoi(ctx.DefaultQuery("limit", "10"))
	if limit < 1 || limit > 50 {
		limit = 10
	}

	users, err := DataBase.GetActiveUsers(limit)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	ctx.JSON(http.StatusOK, gin.H{"users": users})
}

// GetRecentCommentsHandler 获取最新评论动态
func GetRecentCommentsHandler(ctx *gin.Context) {
	limit, _ := strconv.Atoi(ctx.DefaultQuery("limit", "10"))
	if limit < 1 || limit > 50 {
		limit = 10
	}

	comments, err := DataBase.GetRecentComments(limit)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}
	ctx.JSON(http.StatusOK, gin.H{"comments": comments})
}

// GetGameDetailHandler 获取游戏详情页完整信息
func GetGameDetailHandler(ctx *gin.Context) {
	gameIDStr := ctx.Param("game_id")
	gameID, err := strconv.ParseInt(gameIDStr, 10, 64)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "游戏ID格式错误"})
		return
	}

	detail, err := DataBase.GetGameDetail(gameID)
	if err != nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": err.Error()})
		return
	}

	ctx.JSON(http.StatusOK, gin.H{"detail": detail})
}

// saveUploadedFiles 处理多文件上传，返回保存后的URL路径列表
// formField: 表单中文件字段的name（如 "images"、"videos"）
// subDir: 保存子目录名（如 "forum"）
// maxCount: 最大文件数量
// maxSize: 单文件最大字节数
// allowedExts: 允许的文件扩展名
func saveUploadedFiles(ctx *gin.Context, formField, subDir string, maxCount int, maxSize int64, allowedExts map[string]bool) ([]string, error) {
	form, err := ctx.MultipartForm()
	if err != nil {
		// 没有multipart表单，返回空
		return nil, nil
	}

	files := form.File[formField]
	if len(files) == 0 {
		return nil, nil
	}

	if len(files) > maxCount {
		return nil, fmt.Errorf("%s最多上传%d个文件", formField, maxCount)
	}

	var urls []string
	uploadDir := fmt.Sprintf("./Views/img/%s", subDir)
	os.MkdirAll(uploadDir, 0755)

	for _, header := range files {
		// 大小校验
		if header.Size > maxSize {
			maxMB := maxSize / (1024 * 1024)
			return nil, fmt.Errorf("文件 %s 超过大小限制（最大%dMB）", header.Filename, maxMB)
		}

		// 格式校验
		ext := strings.ToLower(filepath.Ext(header.Filename))
		if !allowedExts[ext] {
			return nil, fmt.Errorf("文件 %s 格式不支持", header.Filename)
		}

		// 生成文件名：时间戳_随机数.后缀
		fileName := fmt.Sprintf("%d_%d%s", time.Now().UnixMilli(), rand.Intn(9999), ext)
		savePath := filepath.Join(uploadDir, fileName)

		// 保存文件
		if err := ctx.SaveUploadedFile(header, savePath); err != nil {
			return nil, fmt.Errorf("文件保存失败")
		}

		// 生成URL路径
		url := fmt.Sprintf("/static/img/%s/%s", subDir, fileName)
		urls = append(urls, url)
	}

	return urls, nil
}
