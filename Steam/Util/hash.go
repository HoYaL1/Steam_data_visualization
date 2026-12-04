package Util

import (
	"crypto/md5"
	"encoding/hex"
)

func Hash(pass string) string { //该匿名函数可以计算密码对应的hash
	hasher := md5.New()        //初始化 MD5 哈希计算器；
	hasher.Write([]byte(pass)) //写入要计算哈希的原始数据（密码）；
	digest := hasher.Sum(nil)  //生成 16 字节的原始 MD5 哈希值；传nil表示不用再添加前缀
	return hex.EncodeToString(digest)
}
