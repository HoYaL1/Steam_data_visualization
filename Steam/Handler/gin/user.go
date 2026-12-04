package handler

import (
	DataBase "Steam/DataBase/gorm"
	"Steam/Util"
	"fmt"
	"github.com/gin-gonic/gin"
	"io"
	"math/rand"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"
)

import "Steam/Handler/model"

// 用户注册接口
func RegistUserHandler(ctx *gin.Context) {
	var user model.User
	if err := ctx.ShouldBind(&user); err != nil {
		ctx.JSON(400, gin.H{"error": err.Error()})
		return
	}

	// 默认头像
	defaultAvatarURL := "/static/img/avatar/default.jpeg"
	avatarURL := defaultAvatarURL

	// 处理上传文件（可选上传！！不上传也能注册）
	file, header, err := ctx.Request.FormFile("avatar_file")
	if err == nil {
		defer file.Close()

		// 大小校验
		if header.Size > 2*1024*1024 {
			ctx.JSON(400, gin.H{"error": "头像不能超过2MB"})
			return
		}

		// 格式校验
		ext := strings.ToLower(filepath.Ext(header.Filename))
		validExts := map[string]bool{
			".jpg":  true,
			".jpeg": true,
			".png":  true,
			".gif":  true,
		}
		if !validExts[ext] {
			ctx.JSON(400, gin.H{"error": "仅支持 jpg/png/jpeg/gif"})
			return
		}

		randomNum := rand.Intn(9999)

		// ✅ 你要的文件名：nickname_随机数.后缀
		fileName := fmt.Sprintf("%s_%d%s", user.Nickname, randomNum, ext)

		// 保存
		savePath := "./Views/img/avatar/" + fileName
		os.MkdirAll("./Views/img/avatar", 0755)

		dst, _ := os.Create(savePath)
		defer dst.Close()
		io.Copy(dst, file)

		avatarURL = "/static/img/avatar/" + fileName
	}

	// 获取角色参数，默认为player；禁止通过注册接口创建admin角色
	role := ctx.PostForm("role")
	if role == "" {
		role = "player"
	}
	if role == "admin" {
		ctx.JSON(http.StatusForbidden, gin.H{"error": "不允许通过注册接口创建超级管理员账户"})
		return
	}
	if role != "player" && role != "developer" {
		role = "player"
	}

	// 调用数据库注册
	uid, err01 := DataBase.RegistUser(user.Name, user.Password, avatarURL, user.Nickname, role)
	if err01 != nil {
		ctx.JSON(500, gin.H{"error": err01.Error()})
		return
	}

	// 成功返回
	ctx.JSON(200, gin.H{
		"msg":     "注册成功",
		"user_id": uid,
		"avatar":  avatarURL,
	})
}

// 用户登入
func LoginHandler(ctx *gin.Context) {
	// 1. 绑定登录参数（只需要 name + password）
	var loginReq model.LoginReq
	err := ctx.ShouldBind(&loginReq)
	if err != nil {
		ctx.JSON(400, gin.H{"error": err.Error()})
		return
	}

	// 2. 查询用户是否存在
	user := DataBase.GetUserByName(loginReq.Name)
	if user == nil {
		ctx.JSON(400, gin.H{"error": "用户不存在"})
		return
	}

	// 3. 校验密码
	if user.Pwd != Util.Hash(loginReq.Password) {
		ctx.JSON(400, gin.H{"error": "密码错误"})
		return
	}

	//  4. 登录成功 → 生成 JWT Token（核心）
	secret := "123456" // 密钥，自己改一个复杂点的
	// 构造 JWT Payload
	payload := Util.JwtPayload{
		Id:         fmt.Sprintf("%d", user.ID), // 用户ID 作为 JWT ID
		IssuedAt:   time.Now().Unix(),
		NotBefore:  time.Now().Unix(),
		Expiration: time.Now().Add(7 * 24 * time.Hour).Unix(), // 7天过期
		UserDefined: map[string]any{
			"name":     user.Name,
			"nickname": user.Nickname,
			"role":     string(user.Role), // 角色信息加入JWT
		},
	}
	// 生成 Token
	token, err := Util.GenJWT(Util.DefaultHeader, payload, secret)
	if err != nil {
		ctx.JSON(500, gin.H{"error": "生成token失败"})
		return
	}
	//  5. 返回 Token 给前端
	ctx.JSON(200, gin.H{
		"msg":   "登录成功",
		"token": token,
		"user": gin.H{
			"id":         user.ID,
			"name":       user.Name,
			"nickname":   user.Nickname,
			"avatar":     user.Avatar,
			"role":       string(user.Role),
			"created_at": user.CreatedAt.Format("2006-01-02"),
		},
	})
}

// 修改密码（需登录）
func ModifyPasswordHandler(ctx *gin.Context) {
	// 从中间件获取用户ID
	uidStr := ctx.GetString("userID")
	uid, err := strconv.Atoi(uidStr)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "用户ID无效"})
		return
	}

	var req model.ModifyPW
	if err := ctx.ShouldBind(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if err := DataBase.UpdatePassword(uid, req.Oldpw, req.Newpw); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	ctx.JSON(http.StatusOK, gin.H{"msg": "密码修改成功"})
}

// 用户注销（需登录）
func LogOffHandler(ctx *gin.Context) {
	uidStr := ctx.GetString("userID")
	uid, err := strconv.Atoi(uidStr)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "用户ID无效"})
		return
	}

	if err := DataBase.LogOffUser(uid); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	ctx.JSON(http.StatusOK, gin.H{"msg": "账号已注销"})
}

// 获取当前登录用户信息（需登录）
func GetUserInfoHandler(ctx *gin.Context) {
	uidStr := ctx.GetString("userID")
	uid, err := strconv.Atoi(uidStr)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "用户ID无效"})
		return
	}

	user := DataBase.GetUserById(uid)
	if user == nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": "用户不存在"})
		return
	}

	ctx.JSON(http.StatusOK, gin.H{
		"user": gin.H{
			"id":         user.ID,
			"name":       user.Name,
			"nickname":   user.Nickname,
			"avatar":     user.Avatar,
			"role":       string(user.Role),
			"created_at": user.CreatedAt.Format("2006-01-02"),
		},
	})
}

// 更新用户Profile（需登录）- 目前仅用于修改密码
func UpdateProfileHandler(ctx *gin.Context) {
	uidStr := ctx.GetString("userID")
	uid, err := strconv.Atoi(uidStr)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "用户ID无效"})
		return
	}

	currentPass := ctx.PostForm("currentPass")
	newPass := ctx.PostForm("newPass")

	// 验证必填字段
	if currentPass == "" || newPass == "" {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "请填写当前密码和新密码"})
		return
	}

	// 修改密码
	if err := DataBase.UpdatePassword(uid, currentPass, newPass); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	ctx.JSON(http.StatusOK, gin.H{
		"msg": "密码修改成功",
	})
}

// 上传头像（需登录）
func UploadAvatarHandler(ctx *gin.Context) {
	uidStr := ctx.GetString("userID")
	uid, err := strconv.Atoi(uidStr)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "用户ID无效"})
		return
	}

	// 获取上传文件（前端 formData.append('avatar', file)）
	file, header, err := ctx.Request.FormFile("avatar")
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "请选择要上传的头像文件"})
		return
	}
	defer file.Close()

	// 大小校验（2MB）
	if header.Size > 2*1024*1024 {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "头像不能超过2MB"})
		return
	}

	// 格式校验
	ext := strings.ToLower(filepath.Ext(header.Filename))
	validExts := map[string]bool{
		".jpg":  true,
		".jpeg": true,
		".png":  true,
		".gif":  true,
	}
	if !validExts[ext] {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "仅支持 jpg/png/jpeg/gif"})
		return
	}

	// 获取用户信息，用于生成文件名
	user := DataBase.GetUserById(uid)
	if user == nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": "用户不存在"})
		return
	}

	randomNum := rand.Intn(9999)
	fileName := fmt.Sprintf("%s_%d%s", user.Nickname, randomNum, ext)

	// 保存到服务器
	savePath := "./Views/img/avatar/" + fileName
	os.MkdirAll("./Views/img/avatar", 0755)

	dst, err := os.Create(savePath)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "文件保存失败"})
		return
	}
	defer dst.Close()
	io.Copy(dst, file)

	avatarURL := "/static/img/avatar/" + fileName

	// 更新数据库中的头像路径
	if err := DataBase.UpdateAvatar(uid, avatarURL); err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	ctx.JSON(http.StatusOK, gin.H{
		"msg":    "头像更新成功",
		"avatar": avatarURL,
	})
}
