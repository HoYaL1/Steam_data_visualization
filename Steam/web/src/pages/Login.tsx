import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuthContext } from '../hooks/useAuthContext';
import { login as loginApi } from '../api/auth';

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

export default function Login() {
  const navigate = useNavigate();
  const { isAuthenticated, user, saveAuth } = useAuthContext();
  const [name, setName] = useState('');
  const [pass, setPass] = useState('');
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<{ text: string; type: 'error' | 'success' } | null>(null);

  useEffect(() => {
    if (isAuthenticated) {
      const role = user?.role || 'player';
      if (role === 'player') {
        navigate('/square');
      } else if (role === 'developer') {
        navigate('/dashboard');
      } else {
        navigate('/dashboard');
      }
    }
  }, [isAuthenticated, navigate, user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setLoading(true);
    try {
      const data = await loginApi(name, pass);
      if (data.token) {
        saveAuth(data.token, data.user);
        setMsg({ text: '登录成功，正在跳转...', type: 'success' });
        const role = data.user?.role || 'player';
        setTimeout(() => {
          if (role === 'player') {
            navigate('/square');
          } else if (role === 'developer') {
            navigate('/dashboard');
          } else {
            navigate('/dashboard');
          }
        }, 800);
      } else {
        setMsg({ text: data.msg || '登录失败', type: 'error' });
      }
    } catch (err: any) {
      setMsg({ text: err.message || '网络错误，请重试', type: 'error' });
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
          <div className="max-w-[460px]">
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

          <motion.h1 className="text-[42px] font-extrabold text-steam-text leading-tight mb-4 tracking-tight" variants={itemVariants}>
            游戏市场聚类分析
            <br />
            <span className="bg-gradient-to-r from-steam-blue to-steam-blue-light bg-clip-text text-transparent">与趋势预测平台</span>
          </motion.h1>

          <motion.p className="text-steam-text-secondary text-[15px] leading-relaxed mb-10 max-w-[400px]" variants={itemVariants}>
            基于机器学习的 Steam 游戏市场智能分析系统，提供数据可视化、聚类分析、趋势预测与 AI 开发顾问服务。
          </motion.p>

          <motion.div className="flex gap-6 text-steam-text-secondary text-[13px]" variants={itemVariants}>
            {['数据可视化大屏', '游戏聚类分析', '市场趋势预测', 'AI 开发顾问'].map((item) => (
              <div key={item} className="flex items-center gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-steam-blue/60" />
                <span className="tracking-wider">{item}</span>
              </div>
            ))}
          </motion.div>
        </div>
      </motion.div>

        <motion.div
          className="w-[480px] flex items-center justify-center px-6"
          variants={cardVariants}
          initial="hidden"
          animate="visible"
        >
        <motion.div
          animate={floatAnimation}
          className="w-full rounded-[32px] px-10 py-12 bg-white/10 backdrop-blur-3xl border border-white/20 shadow-[0_16px_64px_rgba(0,0,0,0.06),0_0_0_1px_rgba(255,255,255,0.3),0_0_80px_rgba(59,130,246,0.06)] relative overflow-hidden"
        >
          <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-white/50 to-transparent" />
          <div className="absolute -top-40 -right-40 w-80 h-80 rounded-full bg-steam-blue/5 blur-3xl" />
          <div className="absolute -bottom-40 -left-40 w-80 h-80 rounded-full bg-steam-blue/5 blur-3xl" />

          <div className="relative">
            <div className="text-center mb-10">
              <div className="text-[24px] font-extrabold text-steam-text tracking-[4px] mb-2">欢迎回来</div>
              <div className="text-steam-text-secondary text-[14px] tracking-wider">登录您的账号以继续</div>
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
              <div className="mb-5">
                <label className="block text-steam-text-secondary text-[13px] mb-2 tracking-[2px] font-semibold">用户名</label>
                <div className="relative">
                  <svg className="absolute left-4 top-1/2 -translate-y-1/2 w-[18px] h-[18px] opacity-30 pointer-events-none" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                  <input
                    type="text"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="请输入您的账号"
                    required
                    className="w-full py-3.5 px-4 pl-12 border border-white/20 rounded-2xl bg-white/20 backdrop-blur-md text-steam-text text-[15px] outline-none transition-all duration-500 placeholder:text-steam-text-muted focus:border-steam-blue/50 focus:bg-white/40 focus:shadow-[0_0_0_4px_rgba(59,130,246,0.08),0_0_24px_rgba(59,130,246,0.06)]"
                  />
                </div>
              </div>

              <div className="mb-6">
                <label className="block text-steam-text-secondary text-[13px] mb-2 tracking-[2px] font-semibold">密码</label>
                <div className="relative">
                  <svg className="absolute left-4 top-1/2 -translate-y-1/2 w-[18px] h-[18px] opacity-30 pointer-events-none" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                  <input
                    type="password"
                    value={pass}
                    onChange={e => setPass(e.target.value)}
                    placeholder="请输入您的密码"
                    required
                    className="w-full py-3.5 px-4 pl-12 border border-white/20 rounded-2xl bg-white/20 backdrop-blur-md text-steam-text text-[15px] outline-none transition-all duration-500 placeholder:text-steam-text-muted focus:border-steam-blue/50 focus:bg-white/40 focus:shadow-[0_0_0_4px_rgba(59,130,246,0.08),0_0_24px_rgba(59,130,246,0.06)]"
                  />
                </div>
              </div>

              <motion.button
                type="submit"
                disabled={loading}
                whileHover={{ scale: 1.02, y: -2 }}
                whileTap={{ scale: 0.98 }}
                transition={{ duration: 0.3 }}
                className="w-full py-3.5 bg-gradient-to-br from-steam-blue via-blue-500 to-steam-blue-light text-white border-none rounded-2xl text-[16px] font-bold tracking-[4px] cursor-pointer mt-2 transition-all duration-500 shadow-[0_4px_20px_rgba(59,130,246,0.2)] hover:shadow-[0_8px_32px_rgba(59,130,246,0.3)] disabled:opacity-50 disabled:cursor-not-allowed relative overflow-hidden"
              >
                <span className="absolute inset-0 bg-gradient-to-t from-transparent via-white/10 to-transparent" />
                <span className="relative">{loading ? '登录中...' : '立即登录'}</span>
              </motion.button>
            </form>

            <div className="text-center mt-8 pt-6 border-t border-white/10 text-steam-text-muted text-[13px] tracking-wider">
              还没有账号？
              <Link to="/register" className="text-steam-blue font-semibold ml-1 hover:text-steam-blue-light transition-colors">立即注册</Link>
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