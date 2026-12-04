package model

// SteamGame 对应 steam_games 表
type SteamGame struct {
	ID              int64   `gorm:"primary_key;AUTO_INCREMENT" json:"id"`
	AppID           int     `gorm:"column:appid;not null" json:"appid"`
	Name            string  `gorm:"column:name;not null" json:"name"`
	ReleaseYear     int     `gorm:"column:release_year" json:"release_year"`
	ReleaseDate     string  `gorm:"column:release_date" json:"release_date"`
	Price           float64 `gorm:"column:price;not null" json:"price"`
	Recommendations int     `gorm:"column:recommendations;not null" json:"recommendations"`
	IsFree          int     `gorm:"column:is_free;not null" json:"is_free"`
}

func (SteamGame) TableName() string {
	return "steam_games"
}

// GameSearchItem 游戏搜索结果项
type GameSearchItem struct {
	ID              int64   `json:"id"`
	AppID           int     `gorm:"column:appid" json:"appid"`
	Name            string  `json:"name"`
	Price           float64 `json:"price"`
	IsFree          int     `gorm:"column:is_free" json:"is_free"`
	Recommendations int     `json:"recommendations"`
	ReleaseYear     int     `gorm:"column:release_year" json:"release_year"`
}
