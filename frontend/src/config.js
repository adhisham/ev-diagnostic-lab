/**
 * Frontend Configuration
 */

export const API_BASE = import.meta.env.VITE_API_URL || '';

export const SYSTEM_VERSION = '2.1.0';
export const DESIGN_LANGUAGE = 'Cyber-Diagnostic-Aesthetic';

export const DEFAULT_VOICE_SETTINGS = {
  enabled: true,
  rate: 1.0,
  pitch: 1.0,
  lang: 'en-US',
  name: ''
};

export async function apiFetch(url, options = {}) {
  const response = await fetch(url, {
    ...options, credentials: 'include',
    headers: { 'X-EV-Request': '1', ...options.headers },
  });
  if (response.status === 401 && !url.endsWith('/auth/login')) {
    window.dispatchEvent(new Event('ev-expired'));
  }
  return response;
}

export async function request(path, options = {}) {
  const response = await apiFetch(API_BASE + path, options);
  const body = await response.json();
  if (!response.ok) {
    const message = typeof body.detail === 'string' ? body.detail : 'Check your input and try again.';
    throw Object.assign(new Error(message), { status: response.status });
  }
  return body;
}

export function submit(path, data) {
  return request(path, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
  });
}

export function preferences(id) {
  const key = name => 'ev.account.' + id + '.' + name;
  return {
    getItem: name => localStorage.getItem(key(name)),
    setItem: (name, value) => localStorage.setItem(key(name), value),
  };
}
