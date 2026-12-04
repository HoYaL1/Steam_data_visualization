package handler

import (
	DataBase "Steam/DataBase/gorm"
	"strconv"

	"github.com/gin-gonic/gin"
	"net/http"
)

// GetAllUsersHandler 获取所有用户列表（仅超级管理员）
func GetAllUsersHandler(ctx *gin.Context) {
	users, err := DataBase.GetAllUsers()
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	// 返回用户列表，隐藏密码字段
	type UserInfo struct {
		ID        int    `json:"id"`
		Name      string `json:"name"`
		Nickname  string `json:"nickname"`
		Avatar    string `json:"avatar"`
		Role      string `json:"role"`
		CreatedAt string `json:"created_at"`
	}

	var list []UserInfo
	for _, u := range users {
		list = append(list, UserInfo{
			ID:        u.ID,
			Name:      u.Name,
			Nickname:  u.Nickname,
			Avatar:    u.Avatar,
			Role:      string(u.Role),
			CreatedAt: u.CreatedAt.Format("2006-01-02"),
		})
	}
	if list == nil {
		list = []UserInfo{}
	}

	ctx.JSON(http.StatusOK, gin.H{"users": list})
}

// UpdateUserRoleHandler 修改用户角色（仅超级管理员）
func UpdateUserRoleHandler(ctx *gin.Context) {
	userIDStr := ctx.Param("id")
	userID, err := strconv.Atoi(userIDStr)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "用户ID格式错误"})
		return
	}

	role := ctx.PostForm("role")
	if role == "" {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "请指定角色"})
		return
	}

	// 校验角色值
	validRoles := map[string]bool{"player": true, "developer": true, "admin": true}
	if !validRoles[role] {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "无效的角色，仅支持 player/developer/admin"})
		return
	}

	if err := DataBase.UpdateUserRole(userID, role); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	ctx.JSON(http.StatusOK, gin.H{"msg": "角色更新成功"})
}
