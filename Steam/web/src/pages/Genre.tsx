import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout/Layout';
import EChartsWrapper from '../components/common/EChartsWrapper';
import { getGenreCluster, getGenreOverview, getGenreAnnualTrends, getGenreStats, getGenreCombinations } from '../api/dashboard';
import type { GenreCluster, GenreAnnualTrend, GenreStats, GenreCombination } from '../types';
import * as echarts from 'echarts';
import { useAuthContext } from '../hooks/useAuthContext';

const colorPalette = ['#3b82f6', '#60a5fa', '#93c5fd', '#1d4ed8', '#2563eb', '#f97316', '#ef4444', '#10b981', '#8b5cf6', '#f59e0b', '#ec4899', '#06b6d4', '#84cc16', '#f43f5e', '#6366f1'];

const lightTooltip = {
  backgroundColor: 'rgba(255,255,255,0.92)',
  borderColor: 'rgba(59,130,246,0.15)',
  textStyle: { color: '#0F172A', fontSize: 13 },
  extraCssText: 'backdrop-filter: blur(20px); border-radius: 14px; box-shadow: 0 8px 32px rgba(0,0,0,0.06);',
};

export default function Genre() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuthContext();
  const [clusters, setClusters] = useState<GenreCluster[]>([]);
  const [genreOverview, setGenreOverview] = useState<any[]>([]);
  const [genreTrends, setGenreTrends] = useState<GenreAnnualTrend[]>([]);
  const [genreStats, setGenreStats] = useState<GenreStats[]>([]);
  const [genreCombos, setGenreCombos] = useState<GenreCombination[]>([]);

  useEffect(() => {
    if (!isAuthenticated) { navigate('/login'); return; }

    getGenreCluster().then(setClusters).catch(console.error);
    getGenreOverview().then(list => setGenreOverview(list || [])).catch(console.error);
    getGenreAnnualTrends().then(setGenreTrends).catch(console.error);
    getGenreStats().then(setGenreStats).catch(console.error);
    getGenreCombinations().then(setGenreCombos).catch(console.error);
  }, [navigate, isAuthenticated]);

  const getGenrePieOption = useCallback((): echarts.EChartsOption => {
    if (genreOverview.length === 0) return {};
    const pieData = genreOverview.map(g => ({
      name: g.genre || g.genre_name,
      value: g.genre_count || g.game_count,
    }));
    return {
      backgroundColor: 'transparent',
      tooltip: { ...lightTooltip, trigger: 'item', formatter: '{b}: {c} ({d}%)' },
      legend: { type: 'scroll', orient: 'vertical', right: '2%', top: 'middle', textStyle: { color: '#334155', fontSize: 12 } },
      series: [{ type: 'pie', radius: ['35%', '65%'], center: ['40%', '50%'], data: pieData, label: { color: '#475569', fontSize: 11, formatter: '{b}\n{d}%' }, labelLine: { lineStyle: { color: 'rgba(148,163,184,0.4)' } }, itemStyle: { borderRadius: 6, borderColor: 'rgba(255,255,255,0.8)', borderWidth: 2 }, emphasis: { itemStyle: { shadowBlur: 20, shadowColor: 'rgba(59,130,246,0.2)' } }, color: colorPalette }],
    };
  }, [genreOverview]);

  const getGenreTrendOption = useCallback((): echarts.EChartsOption => {
    if (genreTrends.length === 0) return {};
    const genreMap: Record<string, Record<number, number>> = {};
    const yearSet = new Set<number>();
    genreTrends.forEach(t => {
      if (!genreMap[t.genre]) genreMap[t.genre] = {};
      genreMap[t.genre][t.year] = t.game_count;
      yearSet.add(t.year);
    });
    const years = Array.from(yearSet).sort();
    const genreNames = Object.keys(genreMap);
    return {
      backgroundColor: 'transparent',
      tooltip: { ...lightTooltip, trigger: 'axis' },
      legend: { type: 'scroll', top: 0, textStyle: { color: '#334155', fontSize: 12 } },
      grid: { left: '8%', right: '5%', top: '18%', bottom: '10%' },
      xAxis: { type: 'category', data: years, boundaryGap: false, axisLine: { lineStyle: { color: 'rgba(148,163,184,0.3)' } }, axisLabel: { color: '#475569', fontSize: 11 } },
      yAxis: { type: 'value', axisLine: { lineStyle: { color: 'rgba(148,163,184,0.2)' } }, splitLine: { lineStyle: { color: 'rgba(148,163,184,0.08)' } }, axisLabel: { color: '#475569', fontSize: 11 } },
      series: genreNames.map((name, i) => ({
        name, type: 'line', stack: 'total', areaStyle: { opacity: 0.25 }, smooth: true,
        emphasis: { focus: 'series' }, lineStyle: { width: 1.5 },
        data: years.map(y => genreMap[name][y] || 0),
        color: colorPalette[i % colorPalette.length],
      })),
    };
  }, [genreTrends]);

  const getGenreRecOption = useCallback((): echarts.EChartsOption => {
    if (genreStats.length === 0) return {};
    const sorted = [...genreStats].sort((a, b) => b.avg_recommendations - a.avg_recommendations).slice(0, 10);
    const names = sorted.map(s => s.genre).reverse();
    const values = sorted.map(s => Math.round(s.avg_recommendations)).reverse();
    return {
      backgroundColor: 'transparent',
      tooltip: { ...lightTooltip, trigger: 'axis' },
      grid: { left: '20%', right: '8%', top: '8%', bottom: '8%' },
      xAxis: { type: 'value', axisLine: { lineStyle: { color: 'rgba(148,163,184,0.2)' } }, splitLine: { lineStyle: { color: 'rgba(148,163,184,0.08)' } }, axisLabel: { color: '#475569', fontSize: 11 } },
      yAxis: { type: 'category', data: names, axisLine: { lineStyle: { color: 'rgba(148,163,184,0.3)' } }, axisLabel: { color: '#334155', fontSize: 12 } },
      series: [{ type: 'bar', data: values, barWidth: '55%', itemStyle: { color: new echarts.graphic.LinearGradient(0, 0, 1, 0, [{ offset: 0, color: '#3b82f6' }, { offset: 1, color: '#93c5fd' }]), borderRadius: [0, 6, 6, 0] }, label: { show: true, position: 'right', color: '#3b82f6', fontSize: 12, fontWeight: 'bold' } }],
    };
  }, [genreStats]);

  const getGenrePriceOption = useCallback((): echarts.EChartsOption => {
    if (genreStats.length === 0) return {};
    const sorted = [...genreStats].sort((a, b) => b.avg_price - a.avg_price).slice(0, 10);
    const names = sorted.map(s => s.genre);
    const prices = sorted.map(s => parseFloat(s.avg_price.toFixed(2)));
    return {
      backgroundColor: 'transparent',
      tooltip: { ...lightTooltip, trigger: 'axis' },
      grid: { left: '8%', right: '5%', top: '10%', bottom: '22%' },
      xAxis: { type: 'category', data: names, axisLine: { lineStyle: { color: 'rgba(148,163,184,0.3)' } }, axisLabel: { color: '#475569', rotate: 30, fontSize: 11 } },
      yAxis: { type: 'value', name: '$', axisLine: { lineStyle: { color: 'rgba(148,163,184,0.2)' } }, splitLine: { lineStyle: { color: 'rgba(148,163,184,0.08)' } }, axisLabel: { color: '#475569', fontSize: 11 } },
      series: [{ type: 'bar', data: prices, barWidth: '50%', itemStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: '#f97316' }, { offset: 1, color: '#ef4444' }]), borderRadius: [6, 6, 0, 0] }, label: { show: true, position: 'top', color: '#f97316', fontSize: 11, fontWeight: 'bold', formatter: '${c}' } }],
    };
  }, [genreStats]);

  const getIndieTrendOption = useCallback((): echarts.EChartsOption => {
    const indieData = genreTrends.filter(t => t.genre === 'Indie');
    if (indieData.length === 0) return {};
    const allGenreByYear: Record<number, number> = {};
    genreTrends.forEach(t => { allGenreByYear[t.year] = (allGenreByYear[t.year] || 0) + t.game_count; });
    const years = indieData.map(d => d.year);
    const ratios = indieData.map((d, i) => parseFloat(((d.game_count / (allGenreByYear[d.year] || 1)) * 100).toFixed(1)));
    return {
      backgroundColor: 'transparent',
      tooltip: { ...lightTooltip, trigger: 'axis', formatter: (p: any) => `${p[0].name}年<br/>Indie占比: <b>${p[0].value}%</b>` },
      grid: { left: '8%', right: '5%', top: '12%', bottom: '14%' },
      xAxis: { type: 'category', data: years, axisLine: { lineStyle: { color: 'rgba(148,163,184,0.3)' } }, axisLabel: { color: '#475569', fontSize: 11 } },
      yAxis: { type: 'value', name: '%', axisLine: { lineStyle: { color: 'rgba(148,163,184,0.2)' } }, splitLine: { lineStyle: { color: 'rgba(148,163,184,0.08)' } }, axisLabel: { color: '#475569', fontSize: 11 } },
      series: [{ name: 'Indie占比', type: 'line', data: ratios, smooth: true, areaStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: 'rgba(16,185,129,0.3)' }, { offset: 1, color: 'rgba(16,185,129,0.02)' }]) }, lineStyle: { color: '#10b981', width: 2.5 }, itemStyle: { color: '#10b981' }, symbol: 'circle', symbolSize: 7, label: { show: true, color: '#10b981', fontWeight: 'bold', fontSize: 12, formatter: '{c}%', position: 'top' } }],
    };
  }, [genreTrends]);

  const getSankeyOption = useCallback((): echarts.EChartsOption => {
    if (genreCombos.length === 0) return {};
    const nodeSet = new Set<string>();
    genreCombos.forEach(c => { nodeSet.add(c.source); nodeSet.add(c.target); });
    const nodes = Array.from(nodeSet).map(n => ({ name: n }));
    const links = genreCombos.map(c => ({ source: c.source, target: c.target, value: c.value }));
    return {
      backgroundColor: 'transparent',
      tooltip: { ...lightTooltip, trigger: 'item' },
      series: [{ type: 'sankey', data: nodes, links, emphasis: { focus: 'adjacency' }, nodeAlign: 'justify', lineStyle: { color: 'gradient', curveness: 0.5, opacity: 0.25 }, itemStyle: { borderWidth: 0 }, label: { color: '#475569', fontSize: 11 }, color: colorPalette }],
    };
  }, [genreCombos]);

  const tagColors = ['bg-blue-50 text-steam-blue border-blue-200', 'bg-orange-50 text-orange-500 border-orange-200', 'bg-red-50 text-red-500 border-red-200'];

  return (
    <Layout>
      <div className="max-w-[1600px] mx-auto px-8 pb-16 pt-8 animate-fade-in-up">
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-steam-text tracking-wide">游戏类型聚类分析</h2>
        </div>

        <div className="glass-card p-6 mb-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {clusters.map(c => (
              <div key={c.cluster_name} className="bg-white/40 backdrop-blur-md rounded-2xl flex items-center gap-4 p-5 border border-white/30 transition-all duration-300 hover:-translate-y-1 hover:shadow-card-hover hover:border-steam-border-hover">
                <img src={c.img_path} alt={c.cluster_name} className="w-[90px] h-[90px] rounded-xl object-cover bg-gray-100 flex-shrink-0 shadow-sm" />
                <div className="flex-1 min-w-0">
                  <div className="text-base text-steam-text font-bold mb-1.5 truncate">{c.cluster_name}</div>
                  <div className="text-xs text-steam-text-muted mb-2 truncate">代表作: {c.representative_game}</div>
                  <div className="flex flex-wrap gap-1.5">
                    {[{ g: c.top1_genre, r: c.top1_ratio }, { g: c.top2_genre, r: c.top2_ratio }, { g: c.top3_genre, r: c.top3_ratio }].map((tag, i) => (
                      <span key={i} className={`px-2.5 py-[3px] rounded-lg text-xs font-semibold border ${tagColors[i]}`}>{tag.g} {tag.r.toFixed(1)}%</span>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="mb-8">
          <h2 className="text-2xl font-bold text-steam-text tracking-wide">游戏类型深度分析</h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {[
            { title: '游戏类型总体分布', option: getGenrePieOption, deps: genreOverview },
            { title: '各类型年度发布趋势', option: getGenreTrendOption, deps: genreTrends },
            { title: '各类型平均推荐数', option: getGenreRecOption, deps: genreStats },
            { title: '各类型平均价格对比', option: getGenrePriceOption, deps: genreStats },
            { title: 'Indie 占比年度变化', option: getIndieTrendOption, deps: genreTrends },
            { title: '类型组合关联分析', option: getSankeyOption, deps: genreCombos },
          ].map((chart, idx) => (
            <div key={idx} className="glass-card-hover p-6">
              <div className="text-base text-steam-text font-bold mb-4 pb-3 border-b border-black/5 tracking-wide">{chart.title}</div>
              <div className="h-[360px]">{chart.deps.length > 0 && <EChartsWrapper option={chart.option()} className="w-full h-full" />}</div>
            </div>
          ))}
        </div>
      </div>
    </Layout>
  );
}