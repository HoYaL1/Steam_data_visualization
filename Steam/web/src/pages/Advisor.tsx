import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout/Layout';
import EChartsWrapper from '../components/common/EChartsWrapper';
import { analyzeGamePlan, getAdvisorGenres } from '../api/advisor';
import type { AdvisorRequest, AdvisorReport, AdvisorGenreOption } from '../types';
import * as echarts from 'echarts';
import { useAuthContext } from '../hooks/useAuthContext';

const monthNames = ['1月','2月','3月','4月','5月','6月','7月','8月','9月','10月','11月','12月'];

const lightTooltip = {
  backgroundColor: 'rgba(255,255,255,0.92)',
  borderColor: 'rgba(59,130,246,0.15)',
  textStyle: { color: '#0F172A', fontSize: 13 },
  extraCssText: 'backdrop-filter: blur(20px); border-radius: 14px; box-shadow: 0 8px 32px rgba(0,0,0,0.06);',
};

export default function Advisor() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuthContext();
  const [genres, setGenres] = useState<AdvisorGenreOption[]>([]);
  const [report, setReport] = useState<AdvisorReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState<AdvisorRequest>({
    primary_genre: 'Action',
    sub_genres: '',
    target_price: 9.99,
    is_free: 0,
    plan_year: 2026,
    plan_month: 6,
    dev_scale: 'indie',
  });

  useEffect(() => {
    if (!isAuthenticated) { navigate('/login'); return; }
    loadGenres();
  }, [navigate, isAuthenticated]);

  const loadGenres = async () => {
    try {
      const data = await getAdvisorGenres();
      setGenres(data);
      if (data.length > 0 && !data.find(g => g.name === form.primary_genre)) {
        setForm(f => ({ ...f, primary_genre: data[0].name }));
      }
    } catch (e) {
      console.error('Failed to load genres:', e);
    }
  };

  const handleAnalyze = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await analyzeGamePlan(form);
      setReport(result);
    } catch (e) {
      setError(e instanceof Error ? e.message : '分析失败');
    } finally {
      setLoading(false);
    }
  };

  const updateForm = (key: keyof AdvisorRequest, value: any) => {
    setForm(f => ({ ...f, [key]: value }));
  };

  const getPriceHeatmapOption = useCallback((): echarts.EChartsOption => {
    if (!report?.price_advice?.price_heatmap?.length) return {};
    const data = report.price_advice.price_heatmap;
    return {
      tooltip: { ...lightTooltip, trigger: 'axis' },
      legend: { data: ['平均推荐数', '游戏数量'], top: 0, textStyle: { color: '#334155', fontSize: 12 } },
      grid: { left: 60, right: 60, top: 40, bottom: 30 },
      xAxis: { type: 'category', data: data.map(d => d.price_bucket), axisLabel: { color: '#475569', fontSize: 10 }, axisLine: { lineStyle: { color: 'rgba(148,163,184,0.3)' } } },
      yAxis: [
        { type: 'value', name: '推荐数', nameTextStyle: { color: '#475569' }, axisLabel: { color: '#475569', fontSize: 11 }, splitLine: { lineStyle: { color: 'rgba(148,163,184,0.08)' } } },
        { type: 'value', name: '游戏数', nameTextStyle: { color: '#475569' }, axisLabel: { color: '#475569', fontSize: 11 }, splitLine: { show: false } },
      ],
      series: [
        { name: '平均推荐数', type: 'bar', data: data.map(d => d.avg_rec), itemStyle: { color: '#3b82f6', borderRadius: [6,6,0,0] }, barWidth: '35%' },
        { name: '游戏数量', type: 'line', yAxisIndex: 1, data: data.map(d => d.game_count), lineStyle: { color: '#f59e0b', width: 2 }, itemStyle: { color: '#f59e0b' }, symbol: 'circle', symbolSize: 6 },
      ],
    };
  }, [report]);

  const getTimingChartOption = useCallback((): echarts.EChartsOption => {
    if (!report?.timing_advice?.all_months?.length) return {};
    const data = report.timing_advice.all_months;
    const bestMonthSet = new Set(report.timing_advice.best_months.map(m => m.month));
    return {
      tooltip: { ...lightTooltip, trigger: 'axis' },
      legend: { data: ['竞争指数', '推荐月份'], top: 0, textStyle: { color: '#334155', fontSize: 12 } },
      grid: { left: 60, right: 30, top: 40, bottom: 30 },
      xAxis: { type: 'category', data: data.map(d => monthNames[d.month - 1]), axisLabel: { color: '#475569', fontSize: 11 }, axisLine: { lineStyle: { color: 'rgba(148,163,184,0.3)' } } },
      yAxis: { type: 'value', name: '竞争指数', nameTextStyle: { color: '#475569' }, axisLabel: { color: '#475569', fontSize: 11 }, splitLine: { lineStyle: { color: 'rgba(148,163,184,0.08)' } } },
      series: [
        {
          name: '竞争指数', type: 'bar', data: data.map(d => ({
            value: Number(d.competition_idx.toFixed(2)),
            itemStyle: { color: bestMonthSet.has(d.month) ? '#10b981' : 'rgba(59,130,246,0.7)', borderRadius: [6,6,0,0] }
          })), barWidth: '50%'
        },
        {
          name: '推荐月份', type: 'bar', data: data.map(d => bestMonthSet.has(d.month) ? Number(d.competition_idx.toFixed(2)) : null as any), barWidth: '50%',
          itemStyle: { color: 'transparent' },
          tooltip: { show: false },
        },
      ],
    };
  }, [report]);

  const getRiskRadarOption = useCallback((): echarts.EChartsOption => {
    if (!report?.risk_advice?.items?.length) return {};
    const items = report.risk_advice.items;
    return {
      tooltip: { ...lightTooltip },
      radar: {
        indicator: items.map(item => ({ name: item.name, max: 100 })),
        shape: 'polygon',
        axisName: { color: '#475569', fontSize: 11 },
        splitArea: { areaStyle: { color: ['rgba(59,130,246,0.02)', 'rgba(59,130,246,0.04)', 'rgba(59,130,246,0.06)', 'rgba(59,130,246,0.08)', 'rgba(59,130,246,0.10)'] } },
        axisLine: { lineStyle: { color: 'rgba(148,163,184,0.3)' } },
        splitLine: { lineStyle: { color: 'rgba(148,163,184,0.15)' } },
      },
      series: [{
        type: 'radar',
        data: [{
          value: items.map(i => Number(i.score.toFixed(1))),
          name: '风险评分',
          lineStyle: { color: '#ef4444', width: 2 },
          areaStyle: { color: 'rgba(239,68,68,0.15)' },
          itemStyle: { color: '#ef4444' },
          symbol: 'circle',
          symbolSize: 6,
        }],
      }],
    };
  }, [report]);

  const getGenreComboOption = useCallback((): echarts.EChartsOption => {
    if (!report?.genre_advice?.top_combos?.length) return {};
    const combos = report.genre_advice.top_combos.slice(0, 8);
    return {
      tooltip: { ...lightTooltip, trigger: 'axis' },
      grid: { left: 120, right: 40, top: 10, bottom: 30 },
      xAxis: { type: 'value', name: '平均推荐数', nameTextStyle: { color: '#475569' }, axisLabel: { color: '#475569', fontSize: 11 }, splitLine: { lineStyle: { color: 'rgba(148,163,184,0.08)' } } },
      yAxis: { type: 'category', data: combos.map(c => c.combo), axisLabel: { color: '#334155', fontSize: 11 }, axisLine: { lineStyle: { color: 'rgba(148,163,184,0.3)' } } },
      series: [{
        type: 'bar',
        data: combos.map(c => ({
          value: c.avg_rec,
          itemStyle: { color: c.is_blue_ocean ? '#10b981' : '#3b82f6', borderRadius: [0,6,6,0] }
        })),
        barWidth: '55%',
        label: { show: true, position: 'right', color: '#475569', fontSize: 10, formatter: (p: any) => p.value?.toLocaleString() || '' },
      }],
    };
  }, [report]);

  const scoreColor = (score: number) => {
    if (score >= 65) return '#10b981';
    if (score >= 40) return '#f59e0b';
    return '#ef4444';
  };
  const riskColor = (level: string) => {
    if (level === '低') return '#10b981';
    if (level === '中') return '#f59e0b';
    return '#ef4444';
  };

  const devScaleOptions = [
    { value: 'indie', label: '独立开发者' },
    { value: 'small', label: '小型团队' },
    { value: 'medium', label: '中型工作室' },
    { value: 'aaa', label: '3A级' },
  ];

  const cardClass = 'bg-white/40 backdrop-blur-md rounded-2xl p-5 border border-white/30 shadow-card';
  const sectionTitle = 'text-sm text-steam-text font-bold mb-3 pb-2.5 border-b border-black/5 tracking-wide';

  return (
    <Layout>
      <div className="max-w-[1600px] mx-auto px-8 pb-16 pt-8 animate-fade-in-up">
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-steam-text tracking-wide">AI 游戏发行顾问</h2>
        </div>

        <div className="flex gap-6">
          {/* ===== 左侧：输入面板 ===== */}
          <div className="w-[340px] shrink-0">
            <div className={`${cardClass} sticky top-24`}>
              <div className={sectionTitle}>🎮 游戏开发规划</div>

              <div className="mb-4">
                <label className="block text-steam-text-secondary text-sm mb-1.5 font-semibold">主类型 *</label>
                <select value={form.primary_genre} onChange={e => updateForm('primary_genre', e.target.value)}
                  className="w-full py-2.5 px-3 border border-white/30 rounded-xl bg-white/40 backdrop-blur-md text-steam-text text-sm outline-none cursor-pointer focus:border-steam-blue transition-all">
                  {genres.map(g => <option key={g.id} value={g.name}>{g.name}</option>)}
                </select>
              </div>

              <div className="mb-4">
                <label className="block text-steam-text-secondary text-sm mb-1.5 font-semibold">副类型（逗号分隔）</label>
                <input type="text" value={form.sub_genres || ''} onChange={e => updateForm('sub_genres', e.target.value)}
                  placeholder="如: Indie, RPG, Adventure"
                  className="w-full py-2.5 px-3 border border-white/30 rounded-xl bg-white/40 backdrop-blur-md text-steam-text text-sm outline-none focus:border-steam-blue placeholder:text-steam-text-muted transition-all" />
              </div>

              <div className="mb-4">
                <label className="block text-steam-text-secondary text-sm mb-1.5 font-semibold">定价策略 *</label>
                <div className="flex gap-2 mb-2">
                  <button onClick={() => updateForm('is_free', 0)}
                    className={`flex-1 py-2 rounded-xl text-sm font-semibold border transition-all duration-300 ${form.is_free === 0 ? 'bg-steam-blue text-white border-transparent shadow-sm' : 'bg-white/30 text-steam-text-secondary border-white/30 hover:border-steam-blue'}`}>
                    付费
                  </button>
                  <button onClick={() => updateForm('is_free', 1)}
                    className={`flex-1 py-2 rounded-xl text-sm font-semibold border transition-all duration-300 ${form.is_free === 1 ? 'bg-steam-blue text-white border-transparent shadow-sm' : 'bg-white/30 text-steam-text-secondary border-white/30 hover:border-steam-blue'}`}>
                    免费
                  </button>
                </div>
                {form.is_free === 0 && (
                  <div className="flex items-center gap-2">
                    <span className="text-steam-text-muted text-sm">$</span>
                    <input type="number" value={form.target_price || ''} onChange={e => updateForm('target_price', parseFloat(e.target.value) || 0)}
                      step="0.01" min="0" placeholder="9.99"
                      className="flex-1 py-2 px-3 border border-white/30 rounded-xl bg-white/40 backdrop-blur-md text-steam-text text-sm outline-none focus:border-steam-blue transition-all" />
                  </div>
                )}
              </div>

              <div className="mb-4">
                <label className="block text-steam-text-secondary text-sm mb-1.5 font-semibold">计划发布时间 *</label>
                <div className="flex gap-2">
                  <select value={form.plan_year} onChange={e => updateForm('plan_year', parseInt(e.target.value))}
                    className="flex-1 py-2.5 px-3 border border-white/30 rounded-xl bg-white/40 backdrop-blur-md text-steam-text text-sm outline-none cursor-pointer focus:border-steam-blue transition-all">
                    {[2025,2026,2027,2028,2029,2030].map(y => <option key={y} value={y}>{y}年</option>)}
                  </select>
                  <select value={form.plan_month || 0} onChange={e => updateForm('plan_month', parseInt(e.target.value))}
                    className="flex-1 py-2.5 px-3 border border-white/30 rounded-xl bg-white/40 backdrop-blur-md text-steam-text text-sm outline-none cursor-pointer focus:border-steam-blue transition-all">
                    <option value={0}>未定</option>
                    {monthNames.map((m, i) => <option key={i} value={i+1}>{m}</option>)}
                  </select>
                </div>
              </div>

              <div className="mb-5">
                <label className="block text-steam-text-secondary text-sm mb-1.5 font-semibold">开发规模</label>
                <div className="grid grid-cols-2 gap-2">
                  {devScaleOptions.map(opt => (
                    <button key={opt.value} onClick={() => updateForm('dev_scale', opt.value)}
                      className={`py-2 rounded-xl text-xs font-semibold border transition-all duration-300 ${form.dev_scale === opt.value ? 'bg-steam-blue text-white border-transparent shadow-sm' : 'bg-white/30 text-steam-text-secondary border-white/30 hover:border-steam-blue'}`}>
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <button onClick={handleAnalyze} disabled={loading}
                className="w-full py-3 bg-gradient-to-r from-steam-blue to-blue-500 text-white rounded-xl text-sm font-bold tracking-wider transition-all duration-300 hover:from-blue-600 hover:to-blue-600 hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed">
                {loading ? '⏳ 分析中...' : '🚀 生成分析报告'}
              </button>

              {error && <div className="mt-3 text-red-500 text-xs text-center">{error}</div>}
            </div>
          </div>

          {/* ===== 右侧：分析报告 ===== */}
          <div className="flex-1 min-w-0">
            {!report && !loading && (
              <div className="flex flex-col items-center justify-center py-32">
                <div className="text-5xl mb-4">🎯</div>
                <div className="text-steam-text text-lg font-semibold mb-2">填写游戏规划信息</div>
                <div className="text-steam-text-muted text-sm">点击"生成分析报告"获取7大维度专业分析</div>
              </div>
            )}

            {loading && (
              <div className="flex flex-col items-center justify-center py-32">
                <div className="w-12 h-12 border-4 border-steam-blue/20 border-t-steam-blue rounded-full animate-spin mb-4" />
                <div className="text-steam-text-secondary text-lg">正在进行7维度分析...</div>
              </div>
            )}

            {report && !loading && (
              <div className="space-y-5">
                {/* 顶部4卡片 */}
                <div className="grid grid-cols-4 gap-4">
                  <div className={cardClass}>
                    <div className="text-steam-text-muted text-xs font-semibold mb-2">成功概率</div>
                    <div className="text-3xl font-bold mb-1" style={{ color: scoreColor(report.success_score) }}>
                      {report.success_score.toFixed(0)}%
                    </div>
                    <div className="flex items-center gap-1.5 mb-2">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${report.success_level === '高' ? 'bg-emerald-50 text-emerald-600' : report.success_level === '中' ? 'bg-amber-50 text-amber-600' : 'bg-red-50 text-red-600'}`}>
                        {report.success_level}概率
                      </span>
                    </div>
                    <div className="text-steam-text-muted text-[11px] leading-relaxed">属于「{report.matched_cluster}」聚类</div>
                  </div>

                  <div className={cardClass}>
                    <div className="text-steam-text-muted text-xs font-semibold mb-2">定价建议</div>
                    {report.is_free === 1 ? (
                      <div className="text-xl font-bold text-emerald-500 mb-1">免费</div>
                    ) : (
                      <>
                        <div className="text-xl font-bold text-steam-blue mb-1">
                          ${report.price_advice.optimal_price.toFixed(2)}
                        </div>
                        <div className="text-steam-text-muted text-[11px]">
                          区间 ${report.price_advice.recommended_min.toFixed(2)}-${report.price_advice.recommended_max.toFixed(2)}
                        </div>
                      </>
                    )}
                    <div className="text-steam-text-muted text-[11px] mt-1">同类型均价 ${report.price_advice.same_genre_avg.toFixed(2)}</div>
                  </div>

                  <div className={cardClass}>
                    <div className="text-steam-text-muted text-xs font-semibold mb-2">最佳发布窗口</div>
                    {report.timing_advice.best_months?.length > 0 ? (
                      <>
                        <div className="text-xl font-bold text-emerald-500 mb-1">
                          {monthNames[report.timing_advice.best_months[0].month - 1]}
                        </div>
                        <div className="text-steam-text-muted text-[11px]">
                          竞争指数 {report.timing_advice.best_months[0].competition_idx.toFixed(2)}
                        </div>
                      </>
                    ) : (
                      <div className="text-steam-text-muted text-sm">数据不足</div>
                    )}
                  </div>

                  <div className={cardClass}>
                    <div className="text-steam-text-muted text-xs font-semibold mb-2">综合风险</div>
                    <div className="text-3xl font-bold mb-1" style={{ color: riskColor(report.risk_advice.risk_level) }}>
                      {report.risk_advice.total_risk.toFixed(0)}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${report.risk_advice.risk_level === '低' ? 'bg-emerald-50 text-emerald-600' : report.risk_advice.risk_level === '中' ? 'bg-amber-50 text-amber-600' : 'bg-red-50 text-red-600'}`}>
                        {report.risk_advice.risk_level}风险
                      </span>
                    </div>
                  </div>
                </div>

                <div className={cardClass}>
                  <div className={sectionTitle}>✅ 成功概率评估</div>
                  <p className="text-steam-text text-sm leading-relaxed">{report.success_detail}</p>
                </div>

                <div className="grid grid-cols-2 gap-5">
                  <div className={cardClass}>
                    <div className={sectionTitle}>💰 定价策略建议</div>
                    <p className="text-steam-text text-sm leading-relaxed mb-4">{report.price_advice.detail}</p>
                    {report.price_advice.price_heatmap?.length > 0 && (
                      <div className="h-[220px]">
                        <EChartsWrapper option={getPriceHeatmapOption()} className="w-full h-full" />
                      </div>
                    )}
                  </div>

                  <div className={cardClass}>
                    <div className={sectionTitle}>🎯 类型组合推荐</div>
                    <p className="text-steam-text text-sm leading-relaxed mb-4">{report.genre_advice.detail}</p>
                    {report.genre_advice.top_combos?.length > 0 && (
                      <div className="h-[220px]">
                        <EChartsWrapper option={getGenreComboOption()} className="w-full h-full" />
                      </div>
                    )}
                  </div>
                </div>

                <div className={cardClass}>
                  <div className={sectionTitle}>📅 发布时机分析</div>
                  <p className="text-steam-text text-sm leading-relaxed mb-4">{report.timing_advice.detail}</p>
                  {report.timing_advice.all_months?.length > 0 && (
                    <div className="h-[280px]">
                      <EChartsWrapper option={getTimingChartOption()} className="w-full h-full" />
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-5">
                  <div className={cardClass}>
                    <div className={sectionTitle}>⚔️ 竞品格局分析</div>
                    <div className="flex items-center gap-3 mb-3">
                      <span className="text-steam-text-muted text-xs">市场密度:</span>
                      <div className="flex-1 h-2 bg-steam-blue-pale rounded-full overflow-hidden">
                        <div className="h-full rounded-full transition-all" style={{ width: `${report.competitor_advice.market_density * 100}%`, background: report.competitor_advice.market_position === '拥挤' ? '#ef4444' : report.competitor_advice.market_position === '稀缺' ? '#10b981' : '#f59e0b' }} />
                      </div>
                      <span className={`text-xs font-semibold ${report.competitor_advice.market_position === '拥挤' ? 'text-red-500' : report.competitor_advice.market_position === '稀缺' ? 'text-emerald-500' : 'text-amber-500'}`}>
                        {report.competitor_advice.market_position}
                      </span>
                    </div>
                    {report.competitor_advice.top_competitors?.length > 0 && (
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                          <thead>
                            <tr className="border-b border-black/5">
                              <th className="text-left py-2 px-2 text-steam-text-muted font-semibold">游戏名</th>
                              <th className="text-right py-2 px-2 text-steam-text-muted font-semibold">价格</th>
                              <th className="text-right py-2 px-2 text-steam-text-muted font-semibold">推荐</th>
                            </tr>
                          </thead>
                          <tbody>
                            {report.competitor_advice.top_competitors.slice(0, 6).map((g, i) => (
                              <tr key={i} className="border-b border-black/5 hover:bg-steam-blue-pale/30 transition-colors">
                                <td className="py-1.5 px-2 text-steam-text truncate max-w-[160px]">{g.name}</td>
                                <td className="py-1.5 px-2 text-right text-steam-text-secondary">{g.price > 0 ? `$${g.price.toFixed(2)}` : '免费'}</td>
                                <td className="py-1.5 px-2 text-right text-steam-text-secondary">{g.recommendations.toLocaleString()}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                    <p className="text-steam-text-muted text-[11px] leading-relaxed mt-3">{report.competitor_advice.detail}</p>
                  </div>

                  <div className={cardClass}>
                    <div className={sectionTitle}>⚠️ 风险评估</div>
                    {report.risk_advice.items?.length > 0 && (
                      <div className="h-[250px] mb-3">
                        <EChartsWrapper option={getRiskRadarOption()} className="w-full h-full" />
                      </div>
                    )}
                    <div className="space-y-1.5">
                      {report.risk_advice.items?.map((item, i) => (
                        <div key={i} className="flex items-center justify-between text-xs">
                          <span className="text-steam-text-secondary">{item.name}</span>
                          <div className="flex items-center gap-2">
                            <div className="w-16 h-1.5 bg-steam-blue-pale rounded-full overflow-hidden">
                              <div className="h-full rounded-full" style={{ width: `${item.score}%`, background: riskColor(item.level) }} />
                            </div>
                            <span className={`font-semibold w-5 text-right ${item.level === '低' ? 'text-emerald-500' : item.level === '中' ? 'text-amber-500' : 'text-red-500'}`}>{item.score.toFixed(0)}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className={cardClass}>
                  <div className={sectionTitle}>📈 ROI预测</div>
                  <div className="grid grid-cols-3 gap-4 mb-4">
                    <div className="bg-red-50 rounded-xl p-4 text-center border border-red-100">
                      <div className="text-steam-text-muted text-xs mb-1">保守估计</div>
                      <div className="text-red-500 text-xl font-bold">{report.roi_advice.conservative_rec.toLocaleString()}</div>
                      <div className="text-steam-text-muted text-[11px]">推荐数(P25)</div>
                      <div className="text-steam-text-muted text-[11px] mt-1">收入 ${report.roi_advice.conservative_rev.toLocaleString()}</div>
                    </div>
                    <div className="bg-amber-50 rounded-xl p-4 text-center border border-amber-100">
                      <div className="text-steam-text-muted text-xs mb-1">基准估计</div>
                      <div className="text-amber-500 text-xl font-bold">{report.roi_advice.base_rec.toLocaleString()}</div>
                      <div className="text-steam-text-muted text-[11px]">推荐数(P50)</div>
                      <div className="text-steam-text-muted text-[11px] mt-1">收入 ${report.roi_advice.base_rev.toLocaleString()}</div>
                    </div>
                    <div className="bg-emerald-50 rounded-xl p-4 text-center border border-emerald-100">
                      <div className="text-steam-text-muted text-xs mb-1">乐观估计</div>
                      <div className="text-emerald-500 text-xl font-bold">{report.roi_advice.optimistic_rec.toLocaleString()}</div>
                      <div className="text-steam-text-muted text-[11px]">推荐数(P75)</div>
                      <div className="text-steam-text-muted text-[11px] mt-1">收入 ${report.roi_advice.optimistic_rev.toLocaleString()}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 text-sm">
                    <span className="text-steam-text-secondary">预计回本周期:</span>
                    <span className="text-steam-text font-bold text-lg">{report.roi_advice.payback_months > 120 ? '120+个月' : `${report.roi_advice.payback_months}个月`}</span>
                  </div>
                  <p className="text-steam-text text-sm leading-relaxed mt-3">{report.roi_advice.detail}</p>
                </div>

                <div className={`${cardClass} border-steam-blue/30`}>
                  <div className={sectionTitle}>💡 综合建议</div>
                  <div className="text-steam-text text-sm leading-relaxed whitespace-pre-line">{report.summary}</div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}