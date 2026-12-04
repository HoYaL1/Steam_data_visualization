import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout/Layout';
import EChartsWrapper from '../components/common/EChartsWrapper';
import { getPredictionTrends, getAllModelPredictionTrends, getGenrePredictionTrends, getPredictionModels, getPredictionInsights } from '../api/prediction';
import type { PredictionResult, PredictionModelMetric, MarketInsight } from '../types';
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

const metricConfig: Record<string, { label: string; unit: string; color: string }> = {
  game_count: { label: '年度游戏发布数量', unit: '款', color: '#3b82f6' },
  avg_price: { label: '平均游戏价格', unit: '$', color: '#f97316' },
  free_ratio: { label: '免费游戏占比', unit: '%', color: '#10b981' },
  avg_recommendations: { label: '平均推荐数', unit: '', color: '#8b5cf6' },
};

const modelLabels: Record<string, string> = {
  LinearRegression: '线性回归',
  ARIMA: 'ARIMA',
  HoltWinters: 'Holt-Winters',
};

export default function Prediction() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuthContext();
  const [globalData, setGlobalData] = useState<PredictionResult[]>([]);
  const [allModelData, setAllModelData] = useState<PredictionResult[]>([]);
  const [genreData, setGenreData] = useState<PredictionResult[]>([]);
  const [modelMetrics, setModelMetrics] = useState<PredictionModelMetric[]>([]);
  const [insights, setInsights] = useState<MarketInsight[]>([]);
  const [selectedModel, setSelectedModel] = useState('LinearRegression');
  const [compareMetric, setCompareMetric] = useState('game_count');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated) { navigate('/login'); return; }
    loadData();
  }, [navigate, isAuthenticated, selectedModel]);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [gTrends, gAllModels, gGenres, gModels, gInsights] = await Promise.all([
        getPredictionTrends(selectedModel),
        getAllModelPredictionTrends(),
        getGenrePredictionTrends(selectedModel),
        getPredictionModels(),
        getPredictionInsights(),
      ]);
      setGlobalData(gTrends);
      setAllModelData(gAllModels);
      setGenreData(gGenres);
      setModelMetrics(gModels);
      setInsights(gInsights);
    } catch (e) {
      console.error('Failed to load prediction data:', e);
      setError(e instanceof Error ? e.message : '数据加载失败，请检查网络连接或重新登录');
    } finally {
      setLoading(false);
    }
  };

  const getGlobalPredictionOption = useCallback((metric: string): echarts.EChartsOption => {
    const cfg = metricConfig[metric];
    if (!cfg) return {};
    const data = globalData.filter(d => d.target_metric === metric && (d.genre === null || d.genre === undefined));
    if (data.length === 0) return {};

    const historyData = data.filter(d => d.is_history === 1).sort((a, b) => a.predict_year - b.predict_year);
    const predData = data.filter(d => d.is_history === 0).sort((a, b) => a.predict_year - b.predict_year);

    const allYears = [...new Set(data.map(d => d.predict_year))].sort();
    const historyMap = new Map(historyData.map(d => [d.predict_year, d]));
    const predMap = new Map(predData.map(d => [d.predict_year, d]));

    const histValues = allYears.map(y => historyMap.get(y) ? Number(historyMap.get(y)!.predicted_value) : null as any);
    const lastHistYear = historyData.length > 0 ? historyData[historyData.length - 1].predict_year : null;
    const predValues = allYears.map(y => {
      if (predMap.has(y)) return Number(predMap.get(y)!.predicted_value);
      if (historyMap.has(y) && y === lastHistYear) return Number(historyMap.get(y)!.predicted_value);
      return null as any;
    });
    const lowerValues = allYears.map(y => predMap.has(y) ? Number(predMap.get(y)!.lower_bound) : null as any);
    const upperValues = allYears.map(y => predMap.has(y) ? Number(predMap.get(y)!.upper_bound) : null as any);

    const bandDiff = allYears.map((y, i) => {
      const u = upperValues[i] as number | null;
      const l = lowerValues[i] as number | null;
      if (u == null || l == null) return null as any;
      return Number((u - l).toFixed(4));
    });

    return {
      tooltip: { ...lightTooltip, trigger: 'axis' },
      legend: { data: ['历史数据', '预测值', '置信区间'], top: 0, textStyle: { color: '#334155', fontSize: 12 } },
      grid: { left: 60, right: 30, top: 40, bottom: 30 },
      xAxis: { type: 'category', data: allYears, ...lightAxis },
      yAxis: { type: 'value', name: cfg.unit, nameTextStyle: { color: '#64748b' }, ...lightAxis },
      series: [
        {
          name: '历史数据', type: 'line', data: histValues, smooth: true,
          lineStyle: { color: cfg.color, width: 2.5 }, itemStyle: { color: cfg.color },
          symbol: 'circle', symbolSize: 7, z: 3,
        },
        {
          name: '预测值', type: 'line', data: predValues, smooth: true,
          lineStyle: { color: cfg.color, width: 2.5, type: 'dashed' }, itemStyle: { color: cfg.color },
          symbol: 'diamond', symbolSize: 9, z: 3,
        },
        {
          name: '下界', type: 'line', data: lowerValues, stack: 'confidence',
          lineStyle: { opacity: 0 }, symbol: 'none',
          areaStyle: { opacity: 0 }, z: 1,
        },
        {
          name: '置信区间', type: 'line', data: bandDiff, stack: 'confidence',
          lineStyle: { opacity: 0 }, symbol: 'none',
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: `${cfg.color}30` },
              { offset: 1, color: `${cfg.color}08` },
            ]),
          }, z: 1,
        },
      ],
    };
  }, [globalData]);

  const getGenrePredictionOption = useCallback((): echarts.EChartsOption => {
    if (genreData.length === 0) return {};
    const genres = [...new Set(genreData.map(d => d.genre).filter(Boolean))];
    const allYears = [...new Set(genreData.map(d => d.predict_year))].sort();

    const series = genres.map((genre, i) => {
      const genreItems = genreData.filter(d => d.genre === genre);
      const histItems = new Map(genreItems.filter(d => d.is_history === 1).map(d => [d.predict_year, d]));
      const predItemsMap = new Map(genreItems.filter(d => d.is_history === 0).map(d => [d.predict_year, d]));

      const values = allYears.map(y => {
        if (histItems.has(y)) return Number(histItems.get(y)!.predicted_value);
        if (predItemsMap.has(y)) return Number(predItemsMap.get(y)!.predicted_value);
        return null as any;
      });

      const allPredItems = genreData.filter(d => d.is_history === 0);
      const firstPredYear = allPredItems.length > 0 ? Math.min(...allPredItems.map(d => d.predict_year)) : 9999;
      const lastHistYear = firstPredYear - 1;

      return {
        name: genre, type: 'line', smooth: true,
        data: values,
        lineStyle: { width: 2 },
        emphasis: { focus: 'series' },
        markLine: i === 0 ? {
          silent: true,
          symbol: 'none',
          lineStyle: { color: '#f59e0b', type: 'dashed', width: 2 },
          data: [{ xAxis: String(lastHistYear), label: { formatter: '← 历史 | 预测 →', color: '#f59e0b', fontSize: 11, position: 'insideEndTop' } }],
        } : undefined,
      };
    });

    return {
      tooltip: { ...lightTooltip, trigger: 'axis' },
      legend: { type: 'scroll', top: 0, textStyle: { color: '#475569', fontSize: 11 } },
      grid: { left: 60, right: 30, top: 40, bottom: 30 },
      xAxis: { type: 'category', data: allYears, ...lightAxis },
      yAxis: { type: 'value', name: '发布量', nameTextStyle: { color: '#64748b' }, ...lightAxis },
      series,
    } as echarts.EChartsOption;
  }, [genreData]);

  const getModelCompareOption = useCallback((): echarts.EChartsOption => {
    const metrics = modelMetrics.filter(m => m.target_metric === compareMetric && (m.genre === null || m.genre === undefined));
    if (metrics.length === 0) return {};

    const modelNames = metrics.map(m => modelLabels[m.model_name] || m.model_name);
    const mapeValues = metrics.map(m => m.mape != null ? Number(m.mape) : 0);
    const rmseValues = metrics.map(m => m.rmse != null ? Number(m.rmse) : 0);
    const r2Values = metrics.map(m => m.r2_score != null ? Number(m.r2_score) : 0);

    return {
      tooltip: { ...lightTooltip, trigger: 'axis' },
      legend: { data: ['MAPE(%)', 'RMSE', 'R²'], top: 0, textStyle: { color: '#334155', fontSize: 12 } },
      grid: { left: 60, right: 60, top: 40, bottom: 30 },
      xAxis: { type: 'category', data: modelNames, ...lightAxis },
      yAxis: [
        { type: 'value', name: '误差', nameTextStyle: { color: '#64748b' }, ...lightAxis },
        { type: 'value', name: 'R²', nameTextStyle: { color: '#64748b' }, ...lightAxis, splitLine: { show: false }, min: 0, max: 1 },
      ],
      series: [
        { name: 'MAPE(%)', type: 'bar', data: mapeValues, itemStyle: { color: '#ef4444', borderRadius: [6, 6, 0, 0] }, barWidth: '25%' },
        { name: 'RMSE', type: 'bar', data: rmseValues, itemStyle: { color: '#f97316', borderRadius: [6, 6, 0, 0] }, barWidth: '25%' },
        { name: 'R²', type: 'line', yAxisIndex: 1, data: r2Values, lineStyle: { color: '#10b981', width: 2.5 }, itemStyle: { color: '#10b981' }, symbol: 'circle', symbolSize: 9 },
      ],
    };
  }, [modelMetrics, compareMetric]);

  const getGlobalMetrics = useCallback(() => {
    return modelMetrics.filter(m => (m.genre === null || m.genre === undefined) && m.target_metric === compareMetric);
  }, [modelMetrics, compareMetric]);

  const getModelOverlayOption = useCallback((): echarts.EChartsOption => {
    const allData = allModelData.filter(d => d.target_metric === compareMetric && (d.genre === null || d.genre === undefined));
    if (allData.length === 0) return {};

    const allYears = [...new Set(allData.map(d => d.predict_year))].sort();
    const models = [...new Set(allData.map(d => d.model_name))];

    const histData = allData.filter(d => d.is_history === 1);
    const histMap = new Map(histData.map(d => [d.predict_year, d.predicted_value]));
    const histValues = allYears.map(y => histMap.has(y) ? Number(histMap.get(y)!) : null as any);

    const modelColors: Record<string, string> = {
      LinearRegression: '#3b82f6',
      ARIMA: '#ef4444',
      HoltWinters: '#10b981',
    };

    const series: any[] = [
      {
        name: '实际值', type: 'line', data: histValues, smooth: true,
        lineStyle: { color: '#1e293b', width: 2.5 }, itemStyle: { color: '#1e293b' },
        symbol: 'circle', symbolSize: 7, z: 5,
      },
    ];

    for (const model of models) {
      const modelPreds = allData.filter(d => d.model_name === model && d.is_history === 0);
      const predMap = new Map(modelPreds.map(d => [d.predict_year, d.predicted_value]));
      const predValues = allYears.map(y => predMap.has(y) ? Number(predMap.get(y)!) : null as any);
      const color = modelColors[model] || '#94a3b8';

      series.push({
        name: modelLabels[model] || model, type: 'line', data: predValues, smooth: true,
        lineStyle: { color, width: 2, type: 'dashed' }, itemStyle: { color },
        symbol: 'diamond', symbolSize: 6, z: 3,
      });
    }

    return {
      tooltip: { ...lightTooltip, trigger: 'axis' },
      legend: { type: 'scroll', top: 0, textStyle: { color: '#475569', fontSize: 11 } },
      grid: { left: 60, right: 30, top: 40, bottom: 30 },
      xAxis: { type: 'category', data: allYears, ...lightAxis },
      yAxis: { type: 'value', name: metricConfig[compareMetric]?.unit || '', nameTextStyle: { color: '#64748b' }, ...lightAxis },
      series,
    } as echarts.EChartsOption;
  }, [allModelData, compareMetric]);

  const hasData = useMemo(() =>
    globalData.length > 0 || allModelData.length > 0 || genreData.length > 0 || modelMetrics.length > 0 || insights.length > 0
  , [globalData, allModelData, genreData, modelMetrics, insights]);

  return (
    <Layout>
      <div className="max-w-[1600px] mx-auto px-8 pb-16 pt-8 animate-fade-in-up">
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-steam-text tracking-wide">市场趋势预测</h2>
        </div>

        {loading && !hasData && (
          <div className="flex flex-col items-center justify-center py-32">
            <div className="w-12 h-12 border-4 border-steam-blue/20 border-t-steam-blue rounded-full animate-spin mb-4" />
            <div className="text-steam-text-secondary text-lg">正在加载预测数据...</div>
          </div>
        )}

        {error && !hasData && (
          <div className="flex flex-col items-center justify-center py-32">
            <div className="text-4xl mb-4">⚠️</div>
            <div className="text-steam-text text-lg font-semibold mb-2">数据加载失败</div>
            <div className="text-steam-text-muted text-sm mb-6">{error}</div>
            <button onClick={() => loadData()} className="btn-primary">重新加载</button>
          </div>
        )}

        {!loading && !error && !hasData && (
          <div className="flex flex-col items-center justify-center py-32">
            <div className="text-4xl mb-4">📊</div>
            <div className="text-steam-text text-lg font-semibold mb-2">暂无预测数据</div>
            <div className="text-steam-text-muted text-sm">请先运行趋势预测脚本生成预测结果</div>
          </div>
        )}

        {insights.length > 0 && (
          <div className="mb-8">
            <h3 className="text-lg font-bold text-steam-text mb-4 pb-3 border-b border-black/5 tracking-wide">市场趋势洞察</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {insights.filter(i => i.genre === '').slice(0, 4).map((insight, idx) => (
                <div key={idx} className="bg-white/40 backdrop-blur-md rounded-2xl p-5 border border-white/30 transition-all duration-300 hover:-translate-y-1 hover:shadow-card-hover hover:border-steam-border-hover">
                  <div className="flex items-center gap-2 mb-3">
                    <span className={`text-lg ${insight.trend === 'up' ? 'text-emerald-500' : insight.trend === 'down' ? 'text-red-500' : 'text-amber-500'}`}>
                      {insight.trend === 'up' ? '📈' : insight.trend === 'down' ? '📉' : '➡️'}
                    </span>
                    <span className="text-sm text-steam-text-secondary font-semibold">
                      {metricConfig[insight.metric]?.label || insight.metric}
                    </span>
                  </div>
                  <div className="text-sm text-steam-text leading-relaxed mb-3">{insight.description}</div>
                  <div className="flex justify-between items-center">
                    <span className="text-xs px-2.5 py-1 rounded-lg bg-blue-50 text-steam-blue font-semibold border border-blue-100">
                      置信度 {insight.confidence}%
                    </span>
                    <span className={`text-sm font-bold ${insight.change_pct > 0 ? 'text-emerald-500' : insight.change_pct < 0 ? 'text-red-500' : 'text-amber-500'}`}>
                      {insight.change_pct > 0 ? '+' : ''}{insight.change_pct.toFixed(1)}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <h3 className="text-lg font-bold text-steam-text mb-4 pb-3 border-b border-black/5 tracking-wide">市场关键指标趋势预测</h3>
        <div className="mb-4 flex items-center gap-3">
          <span className="text-steam-text-muted text-sm">预测模型：</span>
          <select
            value={selectedModel}
            onChange={e => setSelectedModel(e.target.value)}
            className="py-2 px-4 border border-white/30 rounded-xl bg-white/40 backdrop-blur-md text-steam-text text-sm outline-none cursor-pointer focus:border-steam-blue transition-all"
          >
            {Object.entries(modelLabels).map(([key, label]) => (
              <option key={key} value={key}>{label}</option>
            ))}
          </select>
          <span className="text-steam-text-muted text-xs">虚线为预测值，阴影区为95%置信区间</span>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          {Object.entries(metricConfig).map(([metric, cfg]) => (
            <div key={metric} className="glass-card-hover p-6">
              <div className="text-base text-steam-text font-bold mb-4 pb-3 border-b border-black/5 tracking-wide">
                <span style={{ color: cfg.color }}>●</span> {cfg.label}预测
              </div>
              <div className="h-[320px]">
                {globalData.length > 0 && <EChartsWrapper option={getGlobalPredictionOption(metric)} className="w-full h-full" />}
              </div>
            </div>
          ))}
        </div>

        <h3 className="text-lg font-bold text-steam-text mb-4 pb-3 border-b border-black/5 tracking-wide">游戏类型热度趋势预测</h3>
        {insights.filter(i => i.genre !== '').length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            {insights.filter(i => i.genre !== '').slice(0, 8).map((insight, idx) => (
              <div key={idx} className="bg-white/40 backdrop-blur-md rounded-xl p-4 border border-white/30 transition-all duration-300 hover:-translate-y-1 hover:shadow-card-hover">
                <div className="flex items-center gap-2 mb-2">
                  <span className={`text-sm ${insight.trend === 'up' ? 'text-emerald-500' : insight.trend === 'down' ? 'text-red-500' : 'text-amber-500'}`}>
                    {insight.trend === 'up' ? '↑' : insight.trend === 'down' ? '↓' : '→'}
                  </span>
                  <span className="text-sm text-steam-text font-bold truncate">{insight.genre}</span>
                </div>
                <div className="text-xs text-steam-text-secondary leading-relaxed mb-2">{insight.description}</div>
                <span className={`text-xs font-semibold ${insight.change_pct > 0 ? 'text-emerald-500' : insight.change_pct < 0 ? 'text-red-500' : 'text-amber-500'}`}>
                  {insight.change_pct > 0 ? '+' : ''}{insight.change_pct.toFixed(1)}%
                </span>
              </div>
            ))}
          </div>
        )}
        <div className="glass-card-hover p-6 mb-8">
          <div className="h-[400px]">
            {genreData.length > 0 && <EChartsWrapper option={getGenrePredictionOption()} className="w-full h-full" />}
          </div>
        </div>

        <h3 className="text-lg font-bold text-steam-text mb-4 pb-3 border-b border-black/5 tracking-wide">预测模型效果对比</h3>
        <div className="mb-4 flex items-center gap-3">
          <span className="text-steam-text-muted text-sm">对比指标：</span>
          <select
            value={compareMetric}
            onChange={e => setCompareMetric(e.target.value)}
            className="py-2 px-4 border border-white/30 rounded-xl bg-white/40 backdrop-blur-md text-steam-text text-sm outline-none cursor-pointer focus:border-steam-blue transition-all"
          >
            {Object.entries(metricConfig).map(([key, cfg]) => (
              <option key={key} value={key}>{cfg.label}</option>
            ))}
          </select>
        </div>
        <div className="glass-card-hover p-6 mb-6">
          <div className="text-sm text-steam-text font-bold mb-4 pb-3 border-b border-black/5">多模型预测曲线叠加对比</div>
          <div className="h-[380px]">
            {allModelData.length > 0 && <EChartsWrapper option={getModelOverlayOption()} className="w-full h-full" />}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          <div className="glass-card-hover p-6">
            <div className="text-sm text-steam-text font-bold mb-4 pb-3 border-b border-black/5">模型误差指标对比</div>
            <div className="h-[340px]">
              {modelMetrics.length > 0 && <EChartsWrapper option={getModelCompareOption()} className="w-full h-full" />}
            </div>
          </div>
          <div className="glass-card-hover p-6">
            <div className="text-sm text-steam-text font-bold mb-4 pb-3 border-b border-black/5">模型评估详情</div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-black/5">
                    <th className="text-left py-3 px-3 text-steam-text-muted font-semibold">指标</th>
                    <th className="text-left py-3 px-3 text-steam-text-muted font-semibold">模型</th>
                    <th className="text-right py-3 px-3 text-steam-text-muted font-semibold">MAPE(%)</th>
                    <th className="text-right py-3 px-3 text-steam-text-muted font-semibold">RMSE</th>
                    <th className="text-right py-3 px-3 text-steam-text-muted font-semibold">MAE</th>
                    <th className="text-right py-3 px-3 text-steam-text-muted font-semibold">R²</th>
                  </tr>
                </thead>
                <tbody>
                  {getGlobalMetrics().map((m, idx) => (
                    <tr key={idx} className="border-b border-black/5 hover:bg-steam-blue-pale/30 transition-colors">
                      <td className="py-2.5 px-3 text-steam-text-secondary text-xs">{metricConfig[m.target_metric]?.label || m.target_metric}</td>
                      <td className="py-2.5 px-3 text-steam-text font-semibold text-xs">{modelLabels[m.model_name] || m.model_name}</td>
                      <td className="py-2.5 px-3 text-right text-xs" style={{ color: (m.mape ?? 0) < 10 ? '#10b981' : (m.mape ?? 0) < 20 ? '#f59e0b' : '#ef4444' }}>
                        {m.mape != null ? m.mape.toFixed(2) : '-'}
                      </td>
                      <td className="py-2.5 px-3 text-right text-steam-text-secondary text-xs">{m.rmse != null ? m.rmse.toFixed(2) : '-'}</td>
                      <td className="py-2.5 px-3 text-right text-steam-text-secondary text-xs">{m.mae != null ? m.mae.toFixed(2) : '-'}</td>
                      <td className="py-2.5 px-3 text-right text-xs" style={{ color: (m.r2_score ?? 0) > 0.8 ? '#10b981' : (m.r2_score ?? 0) > 0.5 ? '#f59e0b' : '#ef4444' }}>
                        {m.r2_score != null ? m.r2_score.toFixed(4) : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}