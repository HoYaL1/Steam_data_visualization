package DataBase

import (
	"Steam/DataBase/model"
	"Steam/Util"
	"fmt"
	"gorm.io/driver/mysql"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
	"gorm.io/gorm/schema"
	"log"
	"os"
	"path"
	"time"
)

var SteamDB *gorm.DB

func ConnectDB(confDir, confFile, fileType, logDir string) {
	viper := Util.InitViper(confDir, confFile, fileType)
	user := viper.GetString("steam.user")
	pass := viper.GetString("steam.pass")
	host := viper.GetString("steam.host")
	port := viper.GetString("steam.port")
	dbname := "steam"
	logFileName := viper.GetString("steam.log")
	DataSourceName := fmt.Sprintf("%s:%s@tcp(%s:%s)/%s?charset=utf8mb4&parseTime=True&loc=Local",
		user, pass, host, port, dbname)

	//日志控制
	logFile, _ := os.OpenFile(path.Join(logDir, logFileName), os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0666)
	newLogger := logger.New(log.New(logFile, "\r\n", log.LstdFlags), logger.Config{
		SlowThreshold:             100 * time.Millisecond, //耗时超过此值认定为慢查询
		LogLevel:                  logger.Info,            //LogLevel的最低阈值，Silent为不输出日志
		IgnoreRecordNotFoundError: true,                   //忽略RecordNotFound这种错误日志
		Colorful:                  false,                  //禁用颜色
	})

	//创建于数据库的连接
	db, err := gorm.Open(mysql.Open(DataSourceName), &gorm.Config{
		Logger:                 newLogger, //使用自己上面定义的日志控制
		PrepareStmt:            true,      //执行任何SQL时都会创建一个prepared statement并将其缓存，以提高后续的效率
		SkipDefaultTransaction: true,      // 为了确保数据一致性，GORM 会在事务里执行写入操作（创建、更新、删除）。如果没有这方面的要求，您可以在初始化时禁用它，这将获得大约 30%+ 性能提升。
		NamingStrategy: schema.NamingStrategy{ //覆盖默认的NamingStrategy来更改命名约定
			SingularTable: true, //表名映射时不加复数，仅是驼峰-->蛇形
		},
	})
	if err != nil {
		panic(err)
	}

	// ★ 先赋值 SteamDB，后续 AutoMigrate 和清理脏数据需要用到
	SteamDB = db

	// 自动迁移：确保 user_favorite 表存在
	err = SteamDB.AutoMigrate(&model.UserFavorite{})
	if err != nil {
		panic(fmt.Sprintf("AutoMigrate user_favorite 失败: %v", err))
	}

	// 自动迁移：确保 game_reviews 表存在
	err = SteamDB.AutoMigrate(&model.GameReview{})
	if err != nil {
		panic(fmt.Sprintf("AutoMigrate game_reviews 失败: %v", err))
	}

	// 自动迁移：论坛相关表
	err = SteamDB.AutoMigrate(&model.ForumPost{})
	if err != nil {
		panic(fmt.Sprintf("AutoMigrate forum_posts 失败: %v", err))
	}
	err = SteamDB.AutoMigrate(&model.ForumComment{})
	if err != nil {
		panic(fmt.Sprintf("AutoMigrate forum_comments 失败: %v", err))
	}
	err = SteamDB.AutoMigrate(&model.GameRating{})
	if err != nil {
		panic(fmt.Sprintf("AutoMigrate game_ratings 失败: %v", err))
	}
	err = SteamDB.AutoMigrate(&model.UserInteraction{})
	if err != nil {
		panic(fmt.Sprintf("AutoMigrate user_interactions 失败: %v", err))
	}

	// 安全添加 user 表的 role 字段（使用 ALTER TABLE 避免 AutoMigrate 冲突）
	migrateUserRoleField()

	// 自动创建默认超级管理员账户（如果不存在）
	ensureDefaultAdmin()

	// 清理历史脏数据（之前bug导致 game_id 存的是 appid 而非 steam_games.id）
	// 注意：重构后前端直接传 game_id，不再有此问题，但保留清理以兼容旧数据
	CleanOrphanFavorites()

	//连接池控制参数
	sqlDB, _ := db.DB()
	//池子里空闲连接的数量上限（超出此上限就把相应的连接关闭掉）
	sqlDB.SetMaxIdleConns(10)
	//最多开这么多连接
	sqlDB.SetMaxOpenConns(100)
	//一个连接最多可使用这么长时间，超时后连接会自动关闭
	sqlDB.SetConnMaxLifetime(time.Hour)
}

// migrateUserRoleField 安全地为 user 表添加 role 字段
// 使用 ALTER TABLE 而非 AutoMigrate，避免 GORM 尝试重建已有列导致 unique key 冲突
func migrateUserRoleField() {
	// 先检查 role 列是否已存在
	var count int64
	SteamDB.Raw(
		"SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'user' AND COLUMN_NAME = 'role'",
	).Scan(&count)

	if count == 0 {
		// role 列不存在，执行 ALTER TABLE 添加
		err := SteamDB.Exec(
			"ALTER TABLE `user` ADD COLUMN `role` ENUM('player','developer','admin') NOT NULL DEFAULT 'player' COMMENT '用户角色: player=游戏玩家, developer=游戏开发者, admin=超级管理员'",
		).Error
		if err != nil {
			panic(fmt.Sprintf("为 user 表添加 role 字段失败: %v", err))
		}
		log.Println("✅ 已成功为 user 表添加 role 字段")
	}
}

// ensureDefaultAdmin 自动创建默认超级管理员账户（如果不存在任何admin用户）
// 默认账户: admin / admin123
func ensureDefaultAdmin() {
	var count int64
	SteamDB.Table("user").Where("role = ?", "admin").Count(&count)
	if count > 0 {
		log.Println("✅ 检测到已有超级管理员账户，跳过默认管理员创建")
		return
	}

	// 创建默认管理员
	adminName := "admin"
	adminPwd := Util.Hash("admin123")
	adminNickname := "超级管理员"
	adminAvatar := "/static/img/avatar/default.jpeg"

	err := SteamDB.Exec(
		"INSERT INTO `user` (name, password, nickname, avatar, role, create_time) VALUES (?, ?, ?, ?, 'admin', NOW())",
		adminName, adminPwd, adminNickname, adminAvatar,
	).Error
	if err != nil {
		log.Printf("⚠️ 创建默认管理员账户失败（可能用户名已存在）: %v", err)
		return
	}
	log.Println("✅ 已自动创建默认超级管理员账户 → 用户名: admin, 密码: admin123")
	log.Println("   ⚠️ 请登录后立即修改默认密码！")
}
