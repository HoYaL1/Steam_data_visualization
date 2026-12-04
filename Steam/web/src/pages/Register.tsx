import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { register as registerApi } from '../api/auth';
import type { UserRole } from '../types';

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.12, delayChildren: 0.1 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: [0.16, 1, 0.3, 1] as const } },
};

const cardVariants = {
  hidden: { opacity: 0, y: 30, scale: 0.97 },
  visible: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.7, ease: [0.16, 1, 0.3, 1] as const, delay: 0.3 } },
};

const floatAnimation = {
  y: [0, -8, 0],
  transition: { duration: 6, repeat: Infinity, ease: 'easeInOut' as const },
};

export default function Register() {
  const navigate = useNavigate();
  const [nickname, setNickname] = useState('');
  const [name, setName] = useState('');
  const [pass, setPass] = useState('');
  const [pass2, setPass2] = useState('');
  const [role, setRole] = useState<UserRole>('player');
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<{ text: string; type: 'error' | 'success' } | null>(null);

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setAvatarFile(file);
      const reader = new FileReader();
      reader.onload = (ev) => setAvatarPreview(ev.target?.result as string);
      reader.readAsDataURL(file);
    } else {
      setAvatarFile(null);
      setAvatarPreview(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    if (pass !== pass2) {
      setMsg({ text: '两次密码不一致', type: 'error' });
      return;
    }
    setLoading(true);
    try {
      await registerApi(name, pass, nickname, role, avatarFile || undefined);
      setMsg({ text: '注册成功！即将跳转登录页...', type: 'success' });
      setTimeout(() => navigate('/login'), 1500);
    } catch (err: any) {
      setMsg({ text: err.message || '注册失败', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden">
      <div className="fixed inset-0 z-0">
        <img src="/static/img/steam.png?v=2" alt="Steam Background" className="w-full h-full object-cover object-center" />
      </div>
      <div className="fixed inset-0 z-[1] bg-gradient-to-br from-white/60 via-white/40 to-blue-50/50 backdrop-blur-[4px]" />

      <div className="relative z-10 flex w-full max-w-[1100px] mx-auto gap-0">
        <motion.div
          className="flex-1 flex items-center justify-center px-8"
          variants={containerVariants}
          initial="hidden"
          animate="visible"
        >
          <div className="max-w-[420px]">
            <motion.div className="flex items-center gap-3 mb-8" variants={itemVariants}>
              <motion.div
                className="w-12 h-12 rounded-2xl bg-gradient-to-br from-steam-blue to-steam-blue-light flex items-center justify-center shadow-[0_0_30px_rgba(59,130,246,0.3)] relative overflow-hidden"
                animate={{ boxShadow: ['0 0 30px rgba(59,130,246,0.3)', '0 0 44px rgba(59,130,246,0.5)', '0 0 30px rgba(59,130,246,0.3)'] }}
                transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' as const }}
              >
                <div className="absolute inset-0 bg-gradient-to-t from-transparent via-white/20 to-transparent" />
                <svg className="w-7 h-7 text-white relative z-10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
                </svg>
              </motion.div>
              <div className="flex items-baseline gap-2">
                <span className="text-[28px] font-extrabold text-steam-text tracking-[3px] leading-tight">STEAM</span>
                <span className="text-[15px] font-semibold text-steam-text-secondary tracking-[3px]">数据可视化平台</span>
              </div>
            </motion.div>

          <motion.h1 className="text-[36px] font-extrabold text-steam-text leading-tight mb-4 tracking-tight" variants={itemVariants}>
            创建您的
            <br />
            <span className="bg-gradient-to-r from-steam-blue to-steam-blue-light bg-clip-text text-transparent">专属账号</span>
          </motion.h1>

          <motion.p className="text-steam-text-secondary text-[15px] leading-relaxed mb-10" variants={itemVariants}>
            加入 Steam 游戏市场智能分析平台，获取数据可视化、聚类分析、趋势预测与 AI 开发顾问等专业服务。
          </motion.p>

          <motion.div className="space-y-3" variants={itemVariants}>
            {[
              { icon: 'M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5', label: '多维度游戏数据分析' },
              { icon: 'M22 12h-4l-3 9L9 3l-3 9H2', label: '机器学习趋势预测' },
              { icon: 'M12 20h9M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z', label: 'AI 智能开发顾问' },
            ].map((item) => (
              <div key={item.label} className="flex items-center gap-3 text-steam-text-secondary text-[14px]">
                <div className="w-8 h-8 rounded-xl bg-steam-blue/8 border border-steam-blue/15 flex items-center justify-center flex-shrink-0">
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d={item.icon} />
                  </svg>
                </div>
                <span className="tracking-wider">{item.label}</span>
              </div>
            ))}
          </motion.div>
        </div>
      </motion.div>

        <motion.div
          className="w-[520px] flex items-center justify-center px-6 py-6"
          variants={cardVariants}
          initial="hidden"
          animate="visible"
        >
        <motion.div
          animate={floatAnimation}
          className="w-full rounded-[32px] px-10 py-10 bg-white/10 backdrop-blur-3xl border border-white/20 shadow-[0_16px_64px_rgba(0,0,0,0.06),0_0_0_1px_rgba(255,255,255,0.3),0_0_80px_rgba(59,130,246,0.06)] relative overflow-hidden"
        >
          <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-white/50 to-transparent" />
          <div className="absolute -top-40 -right-40 w-80 h-80 rounded-full bg-steam-blue/5 blur-3xl" />
          <div className="absolute -bottom-40 -left-40 w-80 h-80 rounded-full bg-steam-blue/5 blur-3xl" />

          <div className="relative">
            <div className="text-center mb-8">
              <div className="text-[24px] font-extrabold text-steam-text tracking-[4px] mb-2">创建账号</div>
              <div className="text-steam-text-secondary text-[14px] tracking-wider">填写信息以注册新账号</div>
            </div>

            {msg && (
              <div className={`px-4 py-3 rounded-2xl mb-6 text-[13px] tracking-wider backdrop-blur-sm ${
                msg.type === 'error'
                  ? 'bg-red-50/80 text-red-600 border border-red-200/60'
                  : 'bg-emerald-50/80 text-emerald-600 border border-emerald-200/60'
              }`}>
                {msg.text}
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div className="flex gap-3 mb-4">
                <div className="flex-1">
                  <label className="block text-steam-text-secondary text-[12px] mb-1.5 tracking-[2px] font-semibold">昵称</label>
                  <div className="relative">
                    <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 opacity-30 pointer-events-none" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                    <input type="text" value={nickname} onChange={e => setNickname(e.target.value)} placeholder="请输入昵称" required className="w-full py-3 px-3.5 pl-[38px] border border-white/20 rounded-2xl bg-white/20 backdrop-blur-md text-steam-text text-[14px] outline-none transition-all duration-500 placeholder:text-steam-text-muted focus:border-steam-blue/50 focus:bg-white/40 focus:shadow-[0_0_0_4px_rgba(59,130,246,0.08)]" />
                  </div>
                </div>
                <div className="flex-1">
                  <label className="block text-steam-text-secondary text-[12px] mb-1.5 tracking-[2px] font-semibold">用户名</label>
                  <div className="relative">
                    <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 opacity-30 pointer-events-none" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="4"/><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-3.92 7.94"/></svg>
                    <input type="text" value={name} onChange={e => setName(e.target.value)} placeholder="至少2个字符" required minLength={2} className="w-full py-3 px-3.5 pl-[38px] border border-white/20 rounded-2xl bg-white/20 backdrop-blur-md text-steam-text text-[14px] outline-none transition-all duration-500 placeholder:text-steam-text-muted focus:border-steam-blue/50 focus:bg-white/40 focus:shadow-[0_0_0_4px_rgba(59,130,246,0.08)]" />
                  </div>
                </div>
              </div>

              <div className="mb-4">
                <label className="block text-steam-text-secondary text-[12px] mb-1.5 tracking-[2px] font-semibold">密码</label>
                <div className="relative">
                  <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 opacity-30 pointer-events-none" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                  <input type="password" value={pass} onChange={e => setPass(e.target.value)} placeholder="请输入密码" required className="w-full py-3 px-3.5 pl-[38px] border border-white/20 rounded-2xl bg-white/20 backdrop-blur-md text-steam-text text-[14px] outline-none transition-all duration-500 placeholder:text-steam-text-muted focus:border-steam-blue/50 focus:bg-white/40 focus:shadow-[0_0_0_4px_rgba(59,130,246,0.08)]" />
                </div>
              </div>

              <div className="mb-4">
                <label className="block text-steam-text-secondary text-[12px] mb-1.5 tracking-[2px] font-semibold">确认密码</label>
                <div className="relative">
                  <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 opacity-30 pointer-events-none" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
                  <input type="password" value={pass2} onChange={e => setPass2(e.target.value)} placeholder="再次输入密码" required className="w-full py-3 px-3.5 pl-[38px] border border-white/20 rounded-2xl bg-white/20 backdrop-blur-md text-steam-text text-[14px] outline-none transition-all duration-500 placeholder:text-steam-text-muted focus:border-steam-blue/50 focus:bg-white/40 focus:shadow-[0_0_0_4px_rgba(59,130,246,0.08)]" />
                </div>
              </div>

              <div className="mb-4">
                <label className="block text-steam-text-secondary text-[12px] mb-1.5 tracking-[2px] font-semibold">用户角色</label>
                <div className="flex gap-2.5">
                  {[
                    { value: 'player' as UserRole, label: '游戏玩家', desc: '评论、收藏游戏', color: 'green' },
                    { value: 'developer' as UserRole, label: '游戏开发者', desc: '数据分析、AI顾问', color: 'purple' },
                  ].map(opt => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setRole(opt.value)}
                      className={`flex-1 py-3 px-3 rounded-2xl border text-left transition-all duration-500 ${
                        role === opt.value
                          ? opt.color === 'green'
                            ? 'bg-emerald-50/80 border-emerald-300/60 text-emerald-600 shadow-[0_0_16px_rgba(16,185,129,0.1)]'
                            : 'bg-purple-50/80 border-purple-300/60 text-purple-600 shadow-[0_0_16px_rgba(139,92,246,0.1)]'
                          : 'bg-white/20 border-white/20 text-steam-text-secondary hover:border-steam-blue/30 hover:bg-white/30'
                      }`}
                    >
                      <div className="text-[13px] font-semibold tracking-wider">{opt.label}</div>
                      <div className={`text-[11px] mt-1 tracking-wider ${role === opt.value ? 'opacity-80' : 'opacity-50'}`}>{opt.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="mb-5">
                <label className="block text-steam-text-secondary text-[12px] mb-1.5 tracking-[2px] font-semibold">头像</label>
                <div className="flex items-center gap-3.5">
                  <div className="w-14 h-14 rounded-2xl border border-steam-blue/20 bg-white/20 backdrop-blur-sm flex items-center justify-center overflow-hidden flex-shrink-0 transition-all duration-500 hover:border-steam-blue/40 hover:shadow-[0_0_16px_rgba(59,130,246,0.1)]">
                    {avatarPreview ? <img src={avatarPreview} alt="预览" className="w-full h-full object-cover" /> : <span className="text-[22px] opacity-50">📷</span>}
                  </div>
                  <div className="flex-1">
                    <label className="inline-block py-2 px-5 bg-steam-blue/8 border border-steam-blue/20 rounded-xl text-steam-blue text-[13px] cursor-pointer transition-all duration-500 hover:bg-steam-blue/15 hover:border-steam-blue/30 tracking-wider font-medium">
                      选择图片
                      <input type="file" accept=".jpg,.jpeg,.png,.gif" onChange={handleAvatarChange} className="hidden" />
                    </label>
                    <div className="text-steam-text-muted text-[11px] mt-1.5 tracking-wider">JPG / PNG / GIF，不超过 2MB</div>
                  </div>
                </div>
              </div>

              <motion.button
                type="submit"
                disabled={loading}
                whileHover={{ scale: 1.02, y: -2 }}
                whileTap={{ scale: 0.98 }}
                transition={{ duration: 0.3 }}
                className="w-full py-3.5 bg-gradient-to-br from-steam-blue via-blue-500 to-steam-blue-light text-white border-none rounded-2xl text-[16px] font-bold tracking-[4px] cursor-pointer transition-all duration-500 shadow-[0_4px_20px_rgba(59,130,246,0.2)] hover:shadow-[0_8px_32px_rgba(59,130,246,0.3)] disabled:opacity-50 disabled:cursor-not-allowed relative overflow-hidden"
              >
                <span className="absolute inset-0 bg-gradient-to-t from-transparent via-white/10 to-transparent" />
                <span className="relative">{loading ? '注册中...' : '立即注册'}</span>
              </motion.button>
            </form>

            <div className="text-center mt-7 pt-5 border-t border-white/10 text-steam-text-muted text-[13px] tracking-wider">
              已有账号？
              <Link to="/login" className="text-steam-blue font-semibold ml-1 hover:text-steam-blue-light transition-colors">立即登录</Link>
            </div>
          </div>
        </motion.div>
      </motion.div>
      </div>

      <div className="fixed bottom-8 left-12 z-10 text-steam-text/8 text-[24px] font-extrabold tracking-[10px] select-none">
        STEAM®
      </div>
    </div>
  );
}