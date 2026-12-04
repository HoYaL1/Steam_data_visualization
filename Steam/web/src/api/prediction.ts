import { apiFetch } from './client';
import type {
  PredictionResult,
  PredictionModelMetric,
  MarketInsight,
  ApiResponse,
} from '../types';

// 全局趋势预测（指定模型）
export async function getPredictionTrends(model: string = 'LinearRegression'): Promise<PredictionResult[]> {
  const data = await apiFetch<ApiResponse<PredictionResult>>(`/api/prediction/trends?model=${model}`);
  return data.list || [];
}

// 全局趋势预测（所有模型）
export async function getAllModelPredictionTrends(): Promise<PredictionResult[]> {
  const data = await apiFetch<ApiResponse<PredictionResult>>('/api/prediction/trends?model=all');
  return data.list || [];
}

// 类型级别趋势预测
export async function getGenrePredictionTrends(model: string = 'LinearRegression'): Promise<PredictionResult[]> {
  const data = await apiFetch<ApiResponse<PredictionResult>>(`/api/prediction/genre-trends?model=${model}`);
  return data.list || [];
}

// 模型对比评估指标
export async function getPredictionModels(metric?: string): Promise<PredictionModelMetric[]> {
  const params = metric ? `?metric=${metric}` : '';
  const data = await apiFetch<ApiResponse<PredictionModelMetric>>(`/api/prediction/models${params}`);
  return data.list || [];
}

// 预测驱动的市场洞察
export async function getPredictionInsights(): Promise<MarketInsight[]> {
  const data = await apiFetch<ApiResponse<MarketInsight>>('/api/prediction/insights');
  return data.list || [];
}
