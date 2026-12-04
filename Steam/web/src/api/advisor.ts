import { apiFetch } from './client';
import type { AdvisorRequest, AdvisorReport, AdvisorGenreOption, AdvisorAnalyzeResponse } from '../types';

// AI游戏开发顾问分析
export async function analyzeGamePlan(req: AdvisorRequest): Promise<AdvisorReport> {
  const data = await apiFetch<AdvisorAnalyzeResponse>('/api/advisor/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(req),
  });
  return data.report;
}

// 获取可选类型列表
export async function getAdvisorGenres(): Promise<AdvisorGenreOption[]> {
  const data = await apiFetch<{ list: AdvisorGenreOption[] }>('/api/advisor/genres');
  return data.list || [];
}
