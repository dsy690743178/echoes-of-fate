export type AiKind = 'epitaph' | 'daoName' | 'polish';

const MEM_CACHE = new Map<string, string>();
const LS_KEY = 'echoes-of-fate-ai-cache-v1';

function simpleHash(str: string): string {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

function readLsCache(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY) || '{}') as Record<string, string>;
  } catch {
    return {};
  }
}

function writeLsCache(key: string, text: string) {
  try {
    const cur = readLsCache();
    cur[key] = text;
    const keys = Object.keys(cur);
    if (keys.length > 120) {
      for (const k of keys.slice(0, keys.length - 120)) delete cur[k];
    }
    localStorage.setItem(LS_KEY, JSON.stringify(cur));
  } catch {}
}

export async function fetchAiEnhance(
  kind: AiKind,
  payload: Record<string, unknown>,
  variant = 0,
): Promise<string | null> {
  const bodyObj = { kind, payload, variant };
  const bodyStr = JSON.stringify(bodyObj);
  const cacheKey = `${kind}:${simpleHash(bodyStr)}`;

  if (MEM_CACHE.has(cacheKey)) return MEM_CACHE.get(cacheKey)!;
  const ls = readLsCache();
  if (ls[cacheKey]) {
    MEM_CACHE.set(cacheKey, ls[cacheKey]);
    return ls[cacheKey];
  }

  try {
    const res = await fetch('/api/ai-enhance', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: bodyStr,
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { ok?: boolean; text?: string };
    if (!data.ok || typeof data.text !== 'string') return null;
    const text = data.text.trim();
    // 前端兜底过滤：含未替换大括号占位符、连续长英文串或残留斜杠模板的 AI 文本一律弃用，回退本地原文
    if (!text || text.length > 480) return null;
    if (/[{}]/.test(text) || /[A-Za-z]{10,}/.test(text) || /[\u4e00-\u9fa5]\/[\u4e00-\u9fa5]/.test(text)) return null;
    MEM_CACHE.set(cacheKey, text);
    writeLsCache(cacheKey, text);
    return text;
  } catch {
    return null;
  }
}

export async function fetchDailySeedFromApi(): Promise<{ date: string; seed: string } | null> {
  try {
    const res = await fetch('/api/daily-seed', { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return null;
    const data = (await res.json()) as { ok?: boolean; date?: string; seed?: string };
    if (data.ok && data.date && data.seed) return { date: data.date, seed: data.seed };
    return null;
  } catch {
    return null;
  }
}
