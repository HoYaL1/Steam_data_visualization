import { ReactNode } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuthContext } from '../../hooks/useAuthContext';

interface LayoutProps {
  children: ReactNode;
}

const roleLabels: Record<string, string> = {
  player: '游戏玩家',
  developer: '游戏开发者',
  admin: '超级管理员',
};

export default function Layout({ children }: LayoutProps) {
  const { user, logout } = useAuthContext();
  const navigate = useNavigate();
  const location = useLocation();
  const userRole = user?.role || 'player';

  const getNavItems = () => {
    const items = [];

    if (userRole === 'developer' || userRole === 'admin') {
      items.push({ path: '/dashboard', label: '宏观市场趋势' });
      items.push({ path: '/genre', label: '游戏类型分析' });
      items.push({ path: '/prediction', label: '趋势预测' });
      items.push({ path: '/advisor', label: 'AI开发顾问' });
    }

    items.push({ path: '/square', label: '游戏广场' });

    if (userRole === 'admin') {
      items.push({ path: '/admin', label: '用户管理' });
    }

    return items;
  };

  const navItems = getNavItems();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen relative">
      <div className="fixed inset-0 z-[-1]">
        <img
          src="/static/img/steam.png?v=2"
          alt="Steam Background"
          className="w-full h-full object-cover object-center"
        />
      </div>
      <div className="fixed inset-0 z-[-1] bg-gradient-to-br from-white/60 via-white/40 to-blue-50/50 backdrop-blur-[4px]" />

      <div className="fixed top-5 inset-x-0 z-50 flex justify-center pointer-events-none">
        <motion.nav
          initial={{ y: -24, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] as const }}
          className="flex items-center gap-5 px-7 py-3 bg-white/10 backdrop-blur-2xl saturate-150 border border-white/20 rounded-[40px] shadow-[0_8px_40px_rgba(59,130,246,0.12),0_2px_8px_rgba(0,0,0,0.04)] max-w-[95vw] pointer-events-auto"
        >
        <motion.div
          className="flex items-center gap-2.5 flex-shrink-0"
          whileHover={{ scale: 1.02 }}
          transition={{ duration: 0.3 }}
        >
          <motion.div
            className="w-9 h-9 rounded-xl bg-gradient-to-br from-steam-blue to-steam-blue-light flex items-center justify-center shadow-[0_0_20px_rgba(59,130,246,0.3)] relative overflow-hidden flex-shrink-0"
            animate={{ boxShadow: ['0 0 20px rgba(59,130,246,0.3)', '0 0 32px rgba(59,130,246,0.45)', '0 0 20px rgba(59,130,246,0.3)'] }}
            transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' as const }}
          >
            <div className="absolute inset-0 bg-gradient-to-t from-transparent via-white/20 to-transparent" />
            <svg className="w-5 h-5 text-white relative z-10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
            </svg>
          </motion.div>
          <span className="text-[15px] font-extrabold tracking-[2px] whitespace-nowrap bg-gradient-to-r from-steam-text via-steam-blue to-steam-text bg-clip-text text-transparent drop-shadow-[0_1px_2px_rgba(59,130,246,0.15)] flex-shrink-0">
            Steam 数据可视化平台
          </span>
        </motion.div>

        <div className="w-px h-6 bg-gradient-to-b from-transparent via-white/30 to-transparent flex-shrink-0" />

        <div className="flex items-center gap-2 flex-shrink-0">
          {navItems.map((item) => {
            const isActive = location.pathname === item.path;
            return (
              <motion.button
                key={item.path}
                onClick={() => navigate(item.path)}
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.96 }}
                transition={{ duration: 0.25, ease: 'easeOut' }}
                className={`relative px-5 py-2 rounded-full text-[13px] font-semibold tracking-[1px] whitespace-nowrap flex-shrink-0 transition-all duration-500 ease-out ${
                  isActive
                    ? 'text-white shadow-[0_2px_12px_rgba(59,130,246,0.3)] drop-shadow-[0_1px_1px_rgba(0,0,0,0.1)]'
                    : 'text-steam-text-dim hover:text-steam-blue'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="nav-active-bg"
                    className="absolute inset-0 rounded-full bg-gradient-to-br from-steam-blue/95 to-steam-blue-light/85 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]"
                    transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                  />
                )}
                <span className="relative z-10 inline-block">{item.label}</span>
              </motion.button>
            );
          })}
        </div>

        <div className="w-px h-6 bg-gradient-to-b from-transparent via-white/30 to-transparent flex-shrink-0" />

        <div className="flex items-center gap-3 flex-shrink-0">
          <motion.span
            whileHover={{ scale: 1.05 }}
            transition={{ duration: 0.25 }}
            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold tracking-wide backdrop-blur-sm ${
              userRole === 'admin'
                ? 'bg-amber-50/80 text-amber-600 border border-amber-200/60'
                : userRole === 'developer'
                ? 'bg-purple-50/80 text-purple-600 border border-purple-200/60'
                : 'bg-emerald-50/80 text-emerald-600 border border-emerald-200/60'
            }`}
          >
            {roleLabels[userRole] || '用户'}
          </motion.span>
          <motion.div
            className="relative group"
            whileHover={{ scale: 1.08 }}
            transition={{ duration: 0.3 }}
          >
            <div className="absolute inset-0 rounded-full bg-steam-blue/20 blur-md opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
            <img
              src={user?.avatar || '/static/img/avatar/default.jpeg'}
              alt="头像"
              className="relative w-8 h-8 rounded-full object-cover border-2 border-white/50 cursor-pointer transition-all duration-500 hover:border-steam-blue hover:shadow-[0_0_16px_rgba(59,130,246,0.25)]"
              onClick={() => navigate('/profile')}
            />
          </motion.div>
          <span className="text-steam-text-dim text-[13px] font-semibold tracking-wide">
            {user?.nickname || '用户'}
          </span>
          <motion.button
            onClick={handleLogout}
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.96 }}
            transition={{ duration: 0.25 }}
            className="px-3.5 py-1.5 text-steam-text-dim border border-white/25 rounded-full text-[12px] font-semibold tracking-wide transition-all duration-500 hover:text-steam-blue hover:border-steam-blue/50 hover:bg-steam-blue-pale/40 hover:shadow-[0_0_12px_rgba(59,130,246,0.1)]"
          >
            退出
          </motion.button>
        </div>
      </motion.nav>
      </div>

      <main className="pt-24">{children}</main>
    </div>
  );
}