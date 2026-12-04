package model

import "time"

// UserRole 用户角色枚举
type UserRole string

const (
	RolePlayer    UserRole = "player"
	RoleDeveloper UserRole = "developer"
	RoleAdmin     UserRole = "admin"
)

type User struct {
	ID        int       `gorm:"primary_key;AUTO_INCREMENT"`
	Name      string    `gorm:"column:name;type:varchar(20);uniqueIndex"`
	Pwd       string    `gorm:"column:password;type:char(32)"`
	Nickname  string    `gorm:"column:nickname;type:varchar(50)"`
	Avatar    string    `gorm:"column:avatar;type:varchar(500);default:'/static/img/avatar/default.jpeg'"` //主要记录头像的url路径 注意进行静态资源的映射
	Role      UserRole  `gorm:"column:role;type:enum('player','developer','admin');default:'player'"` // 用户角色
	CreatedAt time.Time `gorm:"column:create_time;autoCreateTime"`
}
