package model

type User struct {
	Name     string `form:"name" binding:"required,gte=2""`
	Password string `form:"pass" binding:"required"`
	Nickname string `form:"nickname" binding:"required"`
	Role     string `form:"role"` // player/developer/admin, 默认player
	Avatar   string `form:"avatar"`
}

type LoginReq struct {
	Name     string `form:"name" binding:"required"`
	Password string `form:"pass" binding:"required"`
}
type ModifyPW struct {
	//Uid   int    `form:"uid" binging:"required"`
	Oldpw string `form:"old_pass" binding:"required"`
	Newpw string `form:"new_pass" binding:"required"`
}
