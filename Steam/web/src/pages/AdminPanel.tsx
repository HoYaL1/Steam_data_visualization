import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout/Layout';
import { useAuthContext } from '../hooks/useAuthContext';
import { getAllUsers, updateUserRole } from '../api/admin';
import type { AdminUserInfo, UserRole } from '../types';

const roleLabels: Record<string, string> = {
  player: '游戏玩家',
  developer: '游戏开发者',
  admin: '超级管理员',
};

const roleColors: Record<string, string> = {
  player: 'bg-emerald-50 text-emerald-600 border-emerald-200',
  developer: 'bg-purple-50 text-purple-600 border-purple-200',
  admin: 'bg-amber-50 text-amber-600 border-amber-200',
};

export default function AdminPanel() {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuthContext();
  const userRole = user?.role || 'player';

  const [users, setUsers] = useState<AdminUserInfo[]>([]);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<{ text: string; type: 'error' | 'success' } | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getAllUsers();
      setUsers(data.users || []);
    } catch (e: any) {
      setMsg({ text: e.message || '获取用户列表失败', type: 'error' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated || userRole !== 'admin') {
      navigate('/dashboard');
      return;
    }
    loadUsers();
  }, [navigate, isAuthenticated, userRole, loadUsers]);

  const handleRoleChange = async (userId: number, newRole: UserRole) => {
    try {
      await updateUserRole(userId, newRole);
      setMsg({ text: '角色更新成功', type: 'success' });
      loadUsers();
    } catch (e: any) {
      setMsg({ text: e.message || '更新角色失败', type: 'error' });
    }
  };

  const stats = {
    total: users.length,
    players: users.filter(u => u.role === 'player').length,
    developers: users.filter(u => u.role === 'developer').length,
    admins: users.filter(u => u.role === 'admin').length,
  };

  return (
    <Layout>
      <div className="max-w-[1600px] mx-auto px-8 pb-16 pt-8">
        <div className="glass-card p-7 mb-7">
          <div className="text-lg text-steam-text font-bold mb-5 pb-3.5 border-b border-black/5 tracking-wider">🛡️ 用户管理</div>

          {msg && (
            <div className={`px-3.5 py-2.5 rounded-xl mb-4 text-[13px] tracking-wider ${
              msg.type === 'error'
                ? 'bg-red-50 text-red-600 border border-red-200'
                : 'bg-emerald-50 text-emerald-600 border border-emerald-200'
            }`}>
              {msg.text}
            </div>
          )}

          <div className="grid grid-cols-4 gap-4 mb-6">
            {[
              { label: '总用户数', value: stats.total, color: 'text-steam-text' },
              { label: '游戏玩家', value: stats.players, color: 'text-emerald-500' },
              { label: '游戏开发者', value: stats.developers, color: 'text-purple-500' },
              { label: '超级管理员', value: stats.admins, color: 'text-amber-500' },
            ].map(item => (
              <div key={item.label} className="bg-white/40 backdrop-blur-md rounded-2xl py-5 px-5 text-center border border-white/30">
                <div className="text-[13px] text-steam-text-muted mb-2 tracking-wider">{item.label}</div>
                <div className={`text-[28px] font-bold ${item.color}`}>{item.value}</div>
              </div>
            ))}
          </div>

          <div className="mb-6 p-4 rounded-xl bg-amber-50 border border-amber-200">
            <div className="text-sm text-amber-600 font-semibold mb-1">📌 默认管理员账户</div>
            <div className="text-xs text-steam-text-muted">系统已自动创建默认管理员账户（用户名: admin，密码: admin123），请尽快登录修改默认密码。</div>
          </div>

          {loading ? (
            <div className="text-center py-12 text-steam-text-muted">
              <div className="w-8 h-8 border-2 border-steam-blue/20 border-t-steam-blue rounded-full animate-spin mx-auto mb-3" />
              加载中...
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-white/30">
              <table className="w-full">
                <thead>
                  <tr className="bg-steam-blue-pale/50 border-b border-black/5">
                    <th className="text-left py-3 px-4 text-[13px] text-steam-text-muted font-semibold tracking-wider">用户</th>
                    <th className="text-left py-3 px-4 text-[13px] text-steam-text-muted font-semibold tracking-wider">用户名</th>
                    <th className="text-left py-3 px-4 text-[13px] text-steam-text-muted font-semibold tracking-wider">当前角色</th>
                    <th className="text-left py-3 px-4 text-[13px] text-steam-text-muted font-semibold tracking-wider">注册时间</th>
                    <th className="text-right py-3 px-4 text-[13px] text-steam-text-muted font-semibold tracking-wider">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u, idx) => (
                    <tr key={u.id} className={`border-b border-black/5 transition-colors hover:bg-steam-blue-pale/30 ${idx % 2 === 0 ? 'bg-white/20' : 'bg-white/10'}`}>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <img
                            src={u.avatar || '/static/img/avatar/default.jpeg'}
                            alt={u.nickname}
                            className="w-8 h-8 rounded-full object-cover border border-white/30"
                            onError={e => { (e.target as HTMLImageElement).src = '/static/img/avatar/default.jpeg'; }}
                          />
                          <span className="text-sm text-steam-text font-medium">{u.nickname}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-sm text-steam-text-secondary">{u.name}</td>
                      <td className="py-3 px-4">
                        <span className={`inline-block px-2.5 py-1 rounded-lg text-xs font-semibold border ${roleColors[u.role] || ''}`}>
                          {roleLabels[u.role] || u.role}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-sm text-steam-text-muted">{u.created_at}</td>
                      <td className="py-3 px-4 text-right">
                        {u.id !== user?.id ? (
                          <select
                            value={u.role}
                            onChange={e => handleRoleChange(u.id, e.target.value as UserRole)}
                            className="py-1.5 px-3 bg-white/40 backdrop-blur-md border border-white/30 rounded-xl text-sm text-steam-text outline-none cursor-pointer transition-all focus:border-steam-blue"
                          >
                            <option value="player">游戏玩家</option>
                            <option value="developer">游戏开发者</option>
                            <option value="admin">超级管理员</option>
                          </select>
                        ) : (
                          <span className="text-xs text-steam-text-muted">当前账户</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}