// API基础客户端 - 处理token注入和统一错误处理
const BASE_URL = '';

export function getToken(): string | null {
  return localStorage.getItem('token');
}

export function getAuthHeaders(): HeadersInit {
  const token = getToken();
  return token ? { 'Authorization': `Bearer ${token}` } : {};
}

export async function apiFetch<T>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const headers: Record<string, string> = {
    ...getAuthHeaders() as Record<string, string>,
    ...(options.headers as Record<string, string>),
  };

  const resp = await fetch(`${BASE_URL}${url}`, {
    ...options,
    headers: headers as HeadersInit,
  });

  const data = await resp.json();

  if (!resp.ok) {
    throw new Error(data.error || '请求失败');
  }

  return data as T;
}

// FormData专用请求（用于文件上传、登录注册等）
export async function apiFetchFormData<T>(
  url: string,
  formData: FormData,
  method: string = 'POST'
): Promise<T> {
  const resp = await fetch(`${BASE_URL}${url}`, {
    method,
    headers: getAuthHeaders(),
    body: formData,
  });

  const data = await resp.json();

  if (!resp.ok) {
    throw new Error(data.error || '请求失败');
  }

  return data as T;
}
