package Util

import (
	"github.com/gin-gonic/gin"
	"net/http"
	"strings"
)

func AuthMiddleware() gin.HandlerFunc {
	return func(ctx *gin.Context) {
		authHeader := ctx.GetHeader("Authorization")
		if authHeader == "" {
			ctx.JSON(http.StatusUnauthorized, gin.H{"error": "请先登录"})
			ctx.Abort()
			return
		}

		parts := strings.Split(authHeader, " ")
		if len(parts) != 2 || parts[0] != "Bearer" {
			ctx.JSON(http.StatusUnauthorized, gin.H{"error": "token格式不正确"})
			ctx.Abort()
			return
		}
		tokenStr := parts[1]

		secret := "123456"

		_, payload, err := VerifyJwt(tokenStr, secret)
		if err != nil {
			ctx.JSON(http.StatusUnauthorized, gin.H{"error": "token无效或已过期：" + err.Error()})
			ctx.Abort()
			return
		}

		ctx.Set("userID", payload.Id)
		ctx.Set("username", payload.UserDefined["name"])
		ctx.Set("nickname", payload.UserDefined["nickname"])
		// 提取角色信息
		if role, ok := payload.UserDefined["role"]; ok {
			ctx.Set("userRole", role)
		} else {
			ctx.Set("userRole", "player") // 兼容旧token，默认为player
		}

		ctx.Next()
	}
}

// RoleMiddleware 角色验证中间件，只允许指定角色的用户访问
func RoleMiddleware(allowedRoles ...string) gin.HandlerFunc {
	return func(ctx *gin.Context) {
		userRole := ctx.GetString("userRole")
		if userRole == "" {
			ctx.JSON(http.StatusForbidden, gin.H{"error": "无法获取用户角色"})
			ctx.Abort()
			return
		}
		allowed := false
		for _, role := range allowedRoles {
			if userRole == role {
				allowed = true
				break
			}
		}
		if !allowed {
			ctx.JSON(http.StatusForbidden, gin.H{"error": "权限不足，无法访问此功能"})
			ctx.Abort()
			return
		}
		ctx.Next()
	}
}
