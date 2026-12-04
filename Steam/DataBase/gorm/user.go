package DataBase

import (
	"Steam/DataBase/model"
	"Steam/Util"
	"errors"
	"fmt"
	"github.com/go-sql-driver/mysql"
	"gorm.io/gorm"
	"log/slog"
)

// 用户注册
func RegistUser(name, password, avatar, nickname, role string) (int, error) { //头像上传、保存、路径处理 → 全部交给 Handler 层做
	pwd := Util.Hash(password)
	// 校验角色，默认为player
	validRoles := map[string]model.UserRole{
		"player":    model.RolePlayer,
		"developer": model.RoleDeveloper,
		"admin":     model.RoleAdmin,
	}
	userRole := model.RolePlayer
	if r, ok := validRoles[role]; ok {
		userRole = r
	}
	user := model.User{Name: name, Pwd: pwd, Avatar: avatar, Nickname: nickname, Role: userRole}
	if err := SteamDB.Create(&user).Error; err != nil {
		var mysqlerr *mysql.MySQLError
		if errors.As(err, &mysqlerr) {
			if mysqlerr.Number == 1062 {
				return 0, fmt.Errorf("用户名:'%s'已经存在", name)
			} else {
				slog.Error("用户注册失败", "用户名:", name, "报错是:", err)
				return 0, err
			}
		}
	}
	return user.ID, nil
}

// 用户注销
func LogOffUser(uid int) error {
	tx := SteamDB.Delete(&model.User{ID: uid})
	if tx.Error != nil { //系统方面的错误
		slog.Error("注销用户失败", "uid=", uid, "error:", tx.Error)
		return errors.New("用户注销失败,请稍后再试")
	}
	if tx.RowsAffected == 0 { //若没有一行受到影响则表示
		return fmt.Errorf("用户uid=%d不存在", uid)
	}
	return nil
}

// 更新密码
func UpdatePassword(uid int, oldpass, newpass string) error {
	tx := SteamDB.Model(&model.User{}).Where("id=? and password=?", uid, Util.Hash(oldpass)).Update("password", Util.Hash(newpass))
	if tx.Error != nil {
		slog.Error("更新密码失败", "uid=", uid, "error:", tx.Error)
		return errors.New("密码更新失败，请稍后再试")
	}
	if tx.RowsAffected == 0 {
		return errors.New("用户id或旧密码不对")
	}
	return nil
}

// 通过ID找到用户
func GetUserById(uid int) *model.User { //对应的单元测试：传一个真实ID，再传一个假ID
	user := model.User{ID: uid}
	tx := SteamDB.Select("*").First(&user)
	if tx.Error != nil {
		if !errors.Is(tx.Error, gorm.ErrRecordNotFound) {
			slog.Error("GetUserById Failed", "uid=", uid, "error:", tx.Error)
		}
		return nil
	}
	return &user
}

// 通过用户名找到用户
func GetUserByName(name string) *model.User {
	var user model.User
	tx := SteamDB.Select("*").Where("name=?", name).First(&user)
	if tx.Error != nil {
		if !errors.Is(tx.Error, gorm.ErrRecordNotFound) {
			slog.Error("GetUserByName Failed", "name=", name, "error:", tx.Error)
		}
		return nil
	}
	return &user
}

// 更新用户头像
func UpdateAvatar(uid int, avatarURL string) error {
	tx := SteamDB.Model(&model.User{}).Where("id=?", uid).Update("avatar", avatarURL)
	if tx.Error != nil {
		slog.Error("更新头像失败", "uid=", uid, "error:", tx.Error)
		return errors.New("头像更新失败，请稍后再试")
	}
	if tx.RowsAffected == 0 {
		return fmt.Errorf("用户uid=%d不存在", uid)
	}
	return nil
}

// UpdateUserRole 更新用户角色（仅管理员可调用）
func UpdateUserRole(uid int, role string) error {
	validRoles := map[string]bool{"player": true, "developer": true, "admin": true}
	if !validRoles[role] {
		return fmt.Errorf("无效的角色: %s", role)
	}
	tx := SteamDB.Model(&model.User{}).Where("id=?", uid).Update("role", role)
	if tx.Error != nil {
		slog.Error("更新用户角色失败", "uid=", uid, "role=", role, "error=", tx.Error)
		return errors.New("更新用户角色失败")
	}
	if tx.RowsAffected == 0 {
		return fmt.Errorf("用户uid=%d不存在", uid)
	}
	return nil
}

// GetAllUsers 获取所有用户列表（管理后台用）
func GetAllUsers() ([]model.User, error) {
	var users []model.User
	if err := SteamDB.Select("id, name, nickname, avatar, role, create_time").Find(&users).Error; err != nil {
		slog.Error("获取用户列表失败", "error=", err)
		return nil, errors.New("获取用户列表失败")
	}
	return users, nil
}
