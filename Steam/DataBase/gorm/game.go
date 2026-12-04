package DataBase

import (
	"Steam/DataBase/model"
	"fmt"
	"log/slog"
)

// SearchGames 按游戏名称模糊搜索
func SearchGames(keyword string, page, pageSize int) ([]model.GameSearchItem, int64, error) {
	var total int64
	like := "%" + keyword + "%"

	// 先尝试带 is_free 字段查询
	var list []model.GameSearchItem
	offset := (page - 1) * pageSize

	// 计数
	if err := SteamDB.Table("steam_games").Where("name LIKE ?", like).Count(&total).Error; err != nil {
		slog.Error("搜索游戏计数失败", "keyword", keyword, "error", err)
		return nil, 0, fmt.Errorf("搜索游戏失败，steam_games表可能尚未导入数据")
	}

	if total == 0 {
		return []model.GameSearchItem{}, 0, nil
	}

	err := SteamDB.Table("steam_games").
		Select("id, appid, name, price, is_free, recommendations, release_year").
		Where("name LIKE ?", like).
		Order("recommendations DESC").
		Offset(offset).
		Limit(pageSize).
		Scan(&list).Error

	if err != nil {
		// is_free 字段可能不存在，尝试不含 is_free 的查询
		slog.Warn("搜索游戏查询失败，尝试不含is_free字段", "error", err)
		err = SteamDB.Table("steam_games").
			Select("id, appid, name, price, 0 as is_free, recommendations, release_year").
			Where("name LIKE ?", like).
			Order("recommendations DESC").
			Offset(offset).
			Limit(pageSize).
			Scan(&list).Error
		if err != nil {
			slog.Error("搜索游戏查询失败", "keyword", keyword, "error", err)
			return nil, 0, fmt.Errorf("搜索游戏失败")
		}
		// 根据 price 补算 is_free
		for i := range list {
			if list[i].Price == 0 {
				list[i].IsFree = 1
			}
		}
	}

	return list, total, nil
}

// GetGameByID 根据ID获取游戏信息
func GetGameByID(gameID int64) (*model.SteamGame, error) {
	var game model.SteamGame
	if err := SteamDB.Where("id = ?", gameID).First(&game).Error; err != nil {
		return nil, fmt.Errorf("游戏不存在")
	}
	return &game, nil
}
