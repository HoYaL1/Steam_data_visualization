package main

import (
	DataBase "Steam/DataBase/gorm"
	"Steam/Handler/gin"
	"Steam/Util"
	"context"
	"github.com/gin-gonic/gin"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"
)

func main() {
	// 初始化数据库连接
	DataBase.ConnectDB("./Conf", "db", "yaml", "./log")

	r := gin.Default()

	// ===== 静态资源（图片等） =====
	// 本地路径 ./Views/img/avatar/xxx.png → 前端URL /static/img/avatar/xxx.png
	// 添加防缓存中间件，确保图片更新后浏览器能立即看到
	staticGroup := r.Group("/static")
	staticGroup.Use(func(c *gin.Context) {
		c.Header("Cache-Control", "no-cache, no-store, must-revalidate")
		c.Header("Pragma", "no-cache")
		c.Header("Expires", "0")
		c.Next()
	})
	staticGroup.Static("/", "./Views")

	// 首页重定向到 React 前端
	r.GET("/", func(c *gin.Context) {
		c.Redirect(http.StatusFound, "http://localhost:3000")
	})

	// ===== API 路由 =====
	// 公开路由（无需登录）
	r.POST("/user/register", handler.RegistUserHandler)
	r.POST("/user/login", handler.LoginHandler)

	// 需要登录的路由组
	auth := r.Group("/user")
	auth.Use(Util.AuthMiddleware())
	{
		auth.GET("/info", handler.GetUserInfoHandler)        // 获取当前用户信息
		auth.PUT("/password", handler.ModifyPasswordHandler) // 修改密码
		auth.DELETE("/logoff", handler.LogOffHandler)        // 注销账号
		auth.POST("/profile", handler.UpdateProfileHandler)  // 更新用户信息（修改密码）
		auth.POST("/avatar", handler.UploadAvatarHandler)    // 上传头像
	}

	// 游戏搜索（需登录）
	r.GET("/api/games/search", handler.SearchGamesHandler)

	// 可视化大屏API（需登录）
	dashboard := r.Group("/api/dashboard")
	dashboard.Use(Util.AuthMiddleware())
	{
		dashboard.GET("/top10", handler.Top10Handler)
		dashboard.GET("/market-trends", handler.MarketTrendsHandler)
		dashboard.GET("/market-cluster", handler.MarketClusterHandler)
		dashboard.GET("/monthly-stats", handler.MonthlyStatsHandler)
		dashboard.GET("/cluster-scatter", handler.ClusterScatterHandler)
		dashboard.GET("/genre-overview", handler.GenreOverviewHandler)
		dashboard.GET("/genre-cluster", handler.GenreClusterHandler)
		dashboard.GET("/genre-annual-trends", handler.GenreAnnualTrendsHandler)
		dashboard.GET("/genre-stats", handler.GenreAggregateStatsHandler)
		dashboard.GET("/genre-combinations", handler.GenreCombinationsHandler)
	}

	// 趋势预测API（需登录）
	prediction := r.Group("/api/prediction")
	prediction.Use(Util.AuthMiddleware())
	{
		prediction.GET("/trends", handler.PredictionTrendsHandler)
		prediction.GET("/genre-trends", handler.GenrePredictionTrendsHandler)
		prediction.GET("/models", handler.PredictionModelsHandler)
		prediction.GET("/insights", handler.PredictionInsightsHandler)
	}

	// 游戏收藏API（需登录 + player/admin角色）
	favorites := r.Group("/api/user/favorite")
	favorites.Use(Util.AuthMiddleware(), Util.RoleMiddleware("player", "admin"))
	{
		favorites.POST("", handler.AddFavoriteHandler)
		favorites.DELETE("/:id", handler.RemoveFavoriteHandler)
		favorites.DELETE("/game/:game_id", handler.RemoveFavoriteByGameHandler)
		favorites.GET("/list", handler.GetFavoriteListHandler)
		favorites.GET("/stats", handler.GetFavoriteStatsHandler)
		favorites.GET("/check/:game_id", handler.CheckFavoriteHandler)
		favorites.GET("/recommend", handler.GetRecommendationsHandler)
	}

	// AI游戏开发顾问API（需登录）
	advisor := r.Group("/api/advisor")
	advisor.Use(Util.AuthMiddleware())
	{
		advisor.POST("/analyze", handler.AdvisorAnalyzeHandler)
		advisor.GET("/genres", handler.AdvisorGenresHandler)
	}

	// 游戏评论API（需登录）
	reviews := r.Group("/api/reviews")
	reviews.Use(Util.AuthMiddleware())
	{
		reviews.POST("", handler.CreateReviewHandler)                          // 创建/更新评论
		reviews.DELETE("/:id", handler.DeleteReviewHandler)                    // 删除评论
		reviews.GET("", handler.GetReviewListHandler)                          // 评论列表
		reviews.GET("/game/:game_id/stats", handler.GetGameReviewStatsHandler) // 游戏评论统计
		reviews.GET("/game/:game_id/my", handler.GetUserReviewForGameHandler)  // 当前用户对某游戏的评论
	}

	// ===== 论坛API（需登录） =====
	forum := r.Group("/api/forum")
	forum.Use(Util.AuthMiddleware())
	{
		// 帖子
		forum.POST("/posts", handler.CreatePostHandler)       // 创建帖子
		forum.PUT("/posts/:id", handler.UpdatePostHandler)    // 更新帖子
		forum.DELETE("/posts/:id", handler.DeletePostHandler) // 删除帖子
		forum.GET("/posts", handler.GetPostListHandler)       // 帖子列表
		forum.GET("/posts/:id", handler.GetPostDetailHandler) // 帖子详情

		// 评论
		forum.POST("/comments", handler.CreateCommentHandler)       // 创建评论
		forum.DELETE("/comments/:id", handler.DeleteCommentHandler) // 删除评论
		forum.GET("/comments", handler.GetCommentListHandler)       // 评论列表

		// 多维评分
		forum.POST("/ratings", handler.CreateRatingHandler)                          // 创建/更新多维评分
		forum.GET("/ratings/game/:game_id/stats", handler.GetGameRatingStatsHandler) // 评分统计
		forum.GET("/ratings/game/:game_id/my", handler.GetUserRatingForGameHandler)  // 当前用户评分

		// 互动（点赞/踩/举报）
		forum.POST("/interactions", handler.ToggleInteractionHandler) // 切换互动

		// 侧边栏数据
		forum.GET("/hot-games", handler.GetHotGamesHandler)             // 热门游戏榜单
		forum.GET("/active-users", handler.GetActiveUsersHandler)       // 活跃用户排行
		forum.GET("/recent-comments", handler.GetRecentCommentsHandler) // 最新评论动态

		// 游戏详情页
		forum.GET("/game/:game_id/detail", handler.GetGameDetailHandler) // 游戏详情
	}

	// 超级管理员API（需登录 + admin角色）
	admin := r.Group("/api/admin")
	admin.Use(Util.AuthMiddleware(), Util.RoleMiddleware("admin"))
	{
		admin.GET("/users", handler.GetAllUsersHandler)             // 获取所有用户列表
		admin.PUT("/users/:id/role", handler.UpdateUserRoleHandler) // 修改用户角色
	}

	// 创建 HTTP 服务器
	srv := &http.Server{
		Addr:    ":8080",
		Handler: r,
	}

	// 优雅停机
	go func() {
		log.Printf("服务启动，监听 %s", srv.Addr)
		if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatalf("服务启动失败: %v\n", err)
		}
	}()

	// 等待中断信号（Ctrl+C 或 GoLand 停止按钮）
	quit := make(chan os.Signal, 1)
	signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)
	<-quit
	log.Println("\n正在关闭服务...")

	// 设置5秒超时，确保正在处理的请求能够完成
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	if err := srv.Shutdown(ctx); err != nil {
		log.Fatalf("服务关闭失败: %v\n", err)
	}

	log.Println("服务已优雅关闭")
}
