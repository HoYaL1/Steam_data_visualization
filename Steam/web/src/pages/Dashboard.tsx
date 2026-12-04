import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout/Layout';
import EChartsWrapper from '../components/common/EChartsWrapper';
import { getTop10Games, getMarketTrends, getMonthlyStats } from '../api/dashboard';
import type { TopGame, AnnualTrend, MonthlyStat } from '../types';
import { formatPrice, formatNumber } from '../utils/format';
import * as echarts from 'echarts';
import { useAuthContext } from '../hooks/useAuthContext';

const lightAxis = {
  axisLine: { lineStyle: { color: 'rgba(148,163,184,0.3)' } },
  axisTick: { lineStyle: { color: 'rgba(148,163,184,0.3)' } },
  axisLabel: { color: '#475569', fontSize: 11 },
  splitLine: { lineStyle: { color: 'rgba(148,163,184,0.08)' } },
};
const lightTooltip = {
  backgroundColor: 'rgba(255,255,255,0.92)',
  borderColor: 'rgba(59,130,246,0.15)',
  textStyle: { color: '#0F172A', fontSize: 13 },
  extraCssText: 'backdrop-filter: blur(20px); border-radius: 14px; box-shadow: 0 8px 32px rgba(0,0,0,0.06);',
};

export default function Dashboard() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuthContext();
  const [topGames, setTopGames] = useState<TopGame[]>([]);
  const [trends, setTrends] = useState<AnnualTrend[]>([]);
  const [monthlyStats, setMonthlyStats] = useState<MonthlyStat[]>([]);
  const [currentSlide, setCurrentSlide] = useState(0);
  const autoPlayRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!isAuthenticated) { navigate('/login'); return; }

    Promise.all([
      getTop10Games().then(setTopGames).catch(console.error),
      getMarketTrends().then(setTrends).catch(console.error),
      getMonthlyStats().then(setMonthlyStats).catch(console.error),
    ]);
  }, [navigate, isAuthenticated]);

  useEffect(() => {
    if (topGames.length === 0) return;
    autoPlayRef.current = setInterval(() => {
      setCurrentSlide(prev => (prev + 1) % topGames.length);
    }, 4000);
    return () => { if (autoPlayRef.current) clearInterval(autoPlayRef.current); };
  }, [topGames.length]);

  const handleCarouselEnter = () => { if (autoPlayRef.current) clearInterval(autoPlayRef.current); };
  const handleCarouselLeave = () => {
    autoPlayRef.current = setInterval(() => {
      setCurrentSlide(prev => (prev + 1) % topGames.length);
    }, 4000);
  };

  const getAnnualTrendOption = useCallback((): echarts.EChartsOption => {
    if (trends.length === 0) return {};
    const years = trends.map(t => t.year);
    return {
      tooltip: { ...lightTooltip, trigger: 'axis' },
      legend: { data: ['总游戏数', '平均推荐数'], top: 0, textStyle: { color: '#334155', fontSize: 12 } },
      grid: { left: 60, right: 60, top: 40, bottom: 30 },
      xAxis: { type: 'category', data: years, ...lightAxis },
      yAxis: [
        { type: 'value', name: '游戏数', nameTextStyle: { color: '#64748b' }, ...lightAxis },
        { type: 'value', name: '平均推荐', nameTextStyle: { color: '#64748b' }, ...lightAxis, splitLine: { show: false } },
      ],
      series: [
        {
          name: '总游戏数', type: 'line', smooth: true, data: trends.map(t => t.total_games),
          areaStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: 'rgba(59,130,246,0.25)' }, { offset: 1, color: 'rgba(59,130,246,0.02)' }]) },
          lineStyle: { color: '#3b82f6', width: 2.5 }, itemStyle: { color: '#3b82f6' }, symbol: 'circle', symbolSize: 6,
        },
        {
          name: '平均推荐数', type: 'line', smooth: true, yAxisIndex: 1, data: trends.map(t => Math.round(t.avg_recommendations)),
          areaStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: 'rgba(16,185,129,0.2)' }, { offset: 1, color: 'rgba(16,185,129,0.02)' }]) },
          lineStyle: { color: '#10b981', width: 2.5 }, itemStyle: { color: '#10b981' }, symbol: 'circle', symbolSize: 6,
        },
      ],
    };
  }, [trends]);

  const getFreeVsPaidOption = useCallback((): echarts.EChartsOption => {
    if (trends.length === 0) return {};
    const years = trends.map(t => t.year);
    return {
      tooltip: { ...lightTooltip, trigger: 'axis' },
      legend: { data: ['免费游戏', '付费游戏'], top: 0, textStyle: { color: '#334155', fontSize: 12 } },
      grid: { left: 60, right: 30, top: 40, bottom: 30 },
      xAxis: { type: 'category', data: years, ...lightAxis },
      yAxis: { type: 'value', name: '游戏数', nameTextStyle: { color: '#64748b' }, ...lightAxis },
      series: [
        { name: '免费游戏', type: 'bar', stack: 'total', data: trends.map(t => t.free_games), itemStyle: { color: '#10b981', borderRadius: [0, 0, 6, 6] }, emphasis: { focus: 'series' }, barWidth: '50%' },
        { name: '付费游戏', type: 'bar', stack: 'total', data: trends.map(t => t.paid_games), itemStyle: { color: '#3b82f6', borderRadius: [6, 6, 0, 0] }, emphasis: { focus: 'series' }, barWidth: '50%' },
      ],
    };
  }, [trends]);

  const getYearlyCountOption = useCallback((): echarts.EChartsOption => {
    if (trends.length === 0) return {};
    const years = trends.map(t => t.year);
    return {
      tooltip: { ...lightTooltip, trigger: 'axis' },
      legend: { data: ['新增游戏数', '平均价格($)'], top: 0, textStyle: { color: '#334155', fontSize: 12 } },
      grid: { left: 60, right: 60, top: 40, bottom: 30 },
      xAxis: { type: 'category', data: years, ...lightAxis },
      yAxis: [
        { type: 'value', name: '游戏数', nameTextStyle: { color: '#64748b' }, ...lightAxis },
        { type: 'value', name: '平均价格($)', nameTextStyle: { color: '#64748b' }, ...lightAxis, splitLine: { show: false } },
      ],
      series: [
        {
          name: '新增游戏数', type: 'bar', barWidth: '45%', data: trends.map(t => t.total_games),
          itemStyle: { borderRadius: [8, 8, 0, 0], color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: '#3b82f6' }, { offset: 1, color: '#93c5fd' }]) },
          label: { show: true, position: 'top', color: '#3b82f6', fontSize: 11, fontWeight: 600 },
        },
        {
          name: '平均价格($)', type: 'line', smooth: true, yAxisIndex: 1, data: trends.map(t => parseFloat(t.avg_price.toFixed(2))),
          lineStyle: { color: '#f59e0b', width: 2.5 }, itemStyle: { color: '#f59e0b' }, symbol: 'circle', symbolSize: 7,
        },
      ],
    };
  }, [trends]);

  const getMonthlyHeatmapOption = useCallback((): echarts.EChartsOption => {
    if (monthlyStats.length === 0) return {};
    const years = [...new Set(monthlyStats.map(s => s.year))].sort();
    const months = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'];
    const maxVal = Math.max(...monthlyStats.map(s => s.count));
    const yearIdxMap: Record<number, number> = {};
    years.forEach((y, i) => yearIdxMap[y] = i);
    const heatData = monthlyStats.map(s => [s.month - 1, yearIdxMap[s.year], s.count]);

    return {
      tooltip: { ...lightTooltip, formatter: (p: any) => `${years[p.value[1]]}年 ${p.value[0] + 1}月<br/>发布游戏: <b style="color:#3b82f6;font-size:15px">${p.value[2]}</b> 款` },
      grid: { left: 55, right: 30, top: 15, bottom: 65 },
      xAxis: { type: 'category', data: months, ...lightAxis, axisLabel: { color: '#475569', fontSize: 10 }, splitArea: { show: true, areaStyle: { color: ['rgba(148,163,184,0.02)', 'rgba(148,163,184,0.04)'] } } },
      yAxis: { type: 'category', data: years, ...lightAxis, axisLabel: { color: '#334155', fontSize: 11, fontWeight: 600 } },
      visualMap: { min: 0, max: maxVal, calculable: true, orient: 'horizontal', left: 'center', bottom: 4, inRange: { color: ['#f0f9ff', '#e0f2fe', '#bae6fd', '#7dd3fc', '#38bdf8', '#0ea5e9'] }, textStyle: { color: '#475569', fontSize: 11 }, itemWidth: 14, itemHeight: 90, handleStyle: { borderColor: '#bae6fd' } },
      series: [{ type: 'heatmap', data: heatData, label: { show: true, color: '#1e293b', fontSize: 11, fontWeight: 600 }, itemStyle: { borderRadius: 6, borderColor: 'rgba(255,255,255,0.7)', borderWidth: 2 }, emphasis: { itemStyle: { shadowBlur: 12, shadowColor: 'rgba(14,165,233,0.35)', borderRadius: 8, borderColor: 'rgba(14,165,233,0.5)', borderWidth: 2 } } }],
    };
  }, [monthlyStats]);

  return (
    <Layout>
      <div className="max-w-[1600px] mx-auto px-8 pb-16 pt-8 animate-fade-in-up">
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-steam-text tracking-wide">Top 10 推荐游戏</h2>
        </div>

        <div className="mb-10">
          <div
            className="relative overflow-hidden rounded-3xl glass-card"
            onMouseEnter={handleCarouselEnter}
            onMouseLeave={handleCarouselLeave}
          >
            <div className="flex transition-transform duration-700 ease-[cubic-bezier(0.4,0,0.2,1)]" style={{ transform: `translateX(-${currentSlide * 100}%)` }}>
              {topGames.map((g, i) => (
                <div key={g.id} className="min-w-full flex items-center px-12 py-10 gap-10">
                  <div className="relative flex-shrink-0 group cursor-pointer">
                    <img
                      src={g.cover_url}
                      alt={g.name}
                      className="w-[380px] h-[190px] rounded-2xl object-cover bg-gray-100 shadow-lg transition-transform duration-500 group-hover:scale-[1.03]"
                      onError={e => { (e.target as HTMLImageElement).src = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="400" height="200"><rect fill="%23e2e8f0" width="400" height="200"/><text x="50%" y="50%" fill="%2394a3b8" text-anchor="middle" dominant-baseline="middle" font-size="16">暂无封面</text></svg>'; }}
                    />
                    <div className="absolute inset-0 rounded-2xl bg-gradient-to-t from-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-[64px] font-extrabold leading-none mb-1 bg-gradient-to-br from-steam-blue via-steam-blue-light to-steam-blue-lighter bg-clip-text text-transparent">#{i + 1}</div>
                    <div className="text-[30px] text-steam-text font-bold mb-4 tracking-wide truncate">{g.name}</div>
                    <div className="flex gap-8 flex-wrap mb-3">
                      <div className="flex items-center gap-2 text-sm text-steam-text-secondary">
                        <span className="text-steam-text-muted">推荐指数</span>
                        <span className="text-steam-blue font-semibold text-base">{formatNumber(g.recommendations)}</span>
                      </div>
                      <div className="flex items-center gap-2 text-sm text-steam-text-secondary">
                        <span className="text-steam-text-muted">发布年份</span>
                        <span className="text-steam-blue font-semibold text-base">{g.release_year || '-'}</span>
                      </div>
                    </div>
                    <div className={`inline-block px-4 py-1.5 rounded-full text-base font-bold ${
                      g.is_free === 1
                        ? 'bg-emerald-50 text-emerald-600 border border-emerald-200'
                        : 'bg-blue-50 text-steam-blue border border-blue-200'
                    }`}>
                      {formatPrice(g.is_free, g.price)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <button onClick={() => setCurrentSlide(prev => (prev - 1 + topGames.length) % topGames.length)} className="absolute top-1/2 -translate-y-1/2 left-4 w-10 h-10 rounded-full bg-white/60 backdrop-blur-md text-steam-blue border border-white/40 text-xl flex items-center justify-center transition-all hover:bg-white/80 hover:shadow-glow-blue z-10">‹</button>
            <button onClick={() => setCurrentSlide(prev => (prev + 1) % topGames.length)} className="absolute top-1/2 -translate-y-1/2 right-4 w-10 h-10 rounded-full bg-white/60 backdrop-blur-md text-steam-blue border border-white/40 text-xl flex items-center justify-center transition-all hover:bg-white/80 hover:shadow-glow-blue z-10">›</button>
          </div>
          <div className="flex justify-center gap-2 mt-4">
            {topGames.map((_, i) => (
              <button
                key={i}
                onClick={() => setCurrentSlide(i)}
                className={`cursor-pointer transition-all duration-300 rounded-full ${
                  i === currentSlide
                    ? 'w-7 h-2.5 bg-steam-blue shadow-glow-blue'
                    : 'w-2.5 h-2.5 bg-steam-blue-lighter/50 hover:bg-steam-blue-light'
                }`}
              />
            ))}
          </div>
        </div>

        <div className="mb-8">
          <h2 className="text-2xl font-bold text-steam-text tracking-wide">宏观市场趋势</h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="glass-card-hover p-6">
            <div className="text-base text-steam-text font-bold mb-4 pb-3 border-b border-black/5 tracking-wide">游戏发布年度趋势</div>
            <div className="h-[340px]">{trends.length > 0 && <EChartsWrapper option={getAnnualTrendOption()} className="w-full h-full" />}</div>
          </div>
          <div className="glass-card-hover p-6">
            <div className="text-base text-steam-text font-bold mb-4 pb-3 border-b border-black/5 tracking-wide">免费 vs 付费游戏年度占比变化</div>
            <div className="h-[340px]">{trends.length > 0 && <EChartsWrapper option={getFreeVsPaidOption()} className="w-full h-full" />}</div>
          </div>
          <div className="glass-card-hover p-6">
            <div className="text-base text-steam-text font-bold mb-4 pb-3 border-b border-black/5 tracking-wide">月度发布数量热力图</div>
            <div className="h-[340px]">{monthlyStats.length > 0 && <EChartsWrapper option={getMonthlyHeatmapOption()} className="w-full h-full" />}</div>
          </div>
          <div className="glass-card-hover p-6">
            <div className="text-base text-steam-text font-bold mb-4 pb-3 border-b border-black/5 tracking-wide">各年度新增游戏数量对比</div>
            <div className="h-[340px]">{trends.length > 0 && <EChartsWrapper option={getYearlyCountOption()} className="w-full h-full" />}</div>
          </div>
        </div>
      </div>
    </Layout>
  );
}