import AsyncStorage from '@react-native-async-storage/async-storage';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

const getToken = async (): Promise<string | null> => {
  return await AsyncStorage.getItem('auth_token');
};

const authHeaders = async (): Promise<Record<string, string>> => {
  const token = await getToken();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return headers;
};

export const api = {
  // Auth
  register: async (name: string, email: string, password: string) => {
    const res = await fetch(`${BACKEND_URL}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password }),
    });
    if (!res.ok) { const e = await res.json(); throw new Error(e.detail || 'Registration failed'); }
    const data = await res.json();
    await AsyncStorage.setItem('auth_token', data.token);
    return data;
  },

  login: async (email: string, password: string) => {
    const res = await fetch(`${BACKEND_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    if (!res.ok) { const e = await res.json(); throw new Error(e.detail || 'Login failed'); }
    const data = await res.json();
    await AsyncStorage.setItem('auth_token', data.token);
    return data;
  },

  googleAuthSession: async (sessionId: string) => {
    const res = await fetch(`${BACKEND_URL}/api/auth/session?session_id=${sessionId}`, {
      headers: { 'X-Session-ID': sessionId },
    });
    if (!res.ok) throw new Error('Google auth failed');
    const data = await res.json();
    await AsyncStorage.setItem('auth_token', data.token);
    return data;
  },

  getMe: async () => {
    const res = await fetch(`${BACKEND_URL}/api/auth/me`, { headers: await authHeaders() });
    if (!res.ok) throw new Error('Not authenticated');
    return res.json();
  },

  logout: async () => {
    await fetch(`${BACKEND_URL}/api/auth/logout`, { method: 'POST', headers: await authHeaders() });
    await AsyncStorage.removeItem('auth_token');
  },

  // Onboarding
  completeOnboarding: async (data: any) => {
    const res = await fetch(`${BACKEND_URL}/api/onboarding`, {
      method: 'POST', headers: await authHeaders(), body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error('Onboarding failed');
    return res.json();
  },

  // Household
  getHousehold: async () => {
    const res = await fetch(`${BACKEND_URL}/api/household`, { headers: await authHeaders() });
    if (!res.ok) return null;
    return res.json();
  },
  createHousehold: async (name: string) => {
    const res = await fetch(`${BACKEND_URL}/api/household`, {
      method: 'POST', headers: await authHeaders(), body: JSON.stringify({ name }),
    });
    return res.json();
  },
  joinHousehold: async (code: string) => {
    const res = await fetch(`${BACKEND_URL}/api/household/join`, {
      method: 'POST', headers: await authHeaders(), body: JSON.stringify({ invite_code: code }),
    });
    if (!res.ok) { const e = await res.json(); throw new Error(e.detail || 'Invalid code'); }
    return res.json();
  },
  updateHousehold: async (data: any) => {
    const res = await fetch(`${BACKEND_URL}/api/household`, {
      method: 'PUT', headers: await authHeaders(), body: JSON.stringify(data),
    });
    return res.json();
  },

  // Dashboard
  getDashboard: async () => {
    const res = await fetch(`${BACKEND_URL}/api/dashboard`, { headers: await authHeaders() });
    if (!res.ok) return { total_items: 0, expiring_soon: 0, expired: 0, shopping_count: 0, recent_activity: [] };
    return res.json();
  },

  // Pantry
  getPantry: async (category?: string, status?: string) => {
    let url = `${BACKEND_URL}/api/pantry`;
    const params: string[] = [];
    if (category) params.push(`category=${encodeURIComponent(category)}`);
    if (status) params.push(`status=${status}`);
    if (params.length) url += '?' + params.join('&');
    const res = await fetch(url, { headers: await authHeaders() });
    if (!res.ok) return [];
    return res.json();
  },

  addPantryItem: async (item: any) => {
    const res = await fetch(`${BACKEND_URL}/api/pantry`, {
      method: 'POST', headers: await authHeaders(), body: JSON.stringify(item),
    });
    if (!res.ok) { const e = await res.json(); throw new Error(e.detail || 'Failed'); }
    return res.json();
  },

  updatePantryItem: async (itemId: string, data: any) => {
    const res = await fetch(`${BACKEND_URL}/api/pantry/${itemId}`, {
      method: 'PUT', headers: await authHeaders(), body: JSON.stringify(data),
    });
    return res.json();
  },

  deletePantryItem: async (itemId: string) => {
    const res = await fetch(`${BACKEND_URL}/api/pantry/${itemId}`, {
      method: 'DELETE', headers: await authHeaders(),
    });
    return res.json();
  },

  finishItem: async (itemId: string) => {
    const res = await fetch(`${BACKEND_URL}/api/pantry/${itemId}/finish`, {
      method: 'POST', headers: await authHeaders(),
    });
    return res.json();
  },

  discardItem: async (itemId: string) => {
    const res = await fetch(`${BACKEND_URL}/api/pantry/${itemId}/discard`, {
      method: 'POST', headers: await authHeaders(),
    });
    return res.json();
  },

  checkDuplicate: async (name: string) => {
    const res = await fetch(`${BACKEND_URL}/api/pantry/check-duplicate?name=${encodeURIComponent(name)}`, {
      headers: await authHeaders(),
    });
    return res.json();
  },

  addToShopping: async (itemId: string) => {
    const res = await fetch(`${BACKEND_URL}/api/pantry/${itemId}/add-to-shopping`, {
      method: 'POST', headers: await authHeaders(),
    });
    return res.json();
  },

  // Shopping List
  getShoppingList: async () => {
    const res = await fetch(`${BACKEND_URL}/api/shopping`, { headers: await authHeaders() });
    if (!res.ok) return [];
    return res.json();
  },

  addShoppingItem: async (item: any) => {
    const res = await fetch(`${BACKEND_URL}/api/shopping`, {
      method: 'POST', headers: await authHeaders(), body: JSON.stringify(item),
    });
    if (!res.ok) { const e = await res.json(); throw new Error(e.detail || 'Failed to add'); }
    return res.json();
  },

  updateShoppingItem: async (shopId: string, data: any) => {
    const res = await fetch(`${BACKEND_URL}/api/shopping/${shopId}`, {
      method: 'PUT', headers: await authHeaders(), body: JSON.stringify(data),
    });
    return res.json();
  },

  deleteShoppingItem: async (shopId: string) => {
    const res = await fetch(`${BACKEND_URL}/api/shopping/${shopId}`, {
      method: 'DELETE', headers: await authHeaders(),
    });
    return res.json();
  },

  // Logs
  getLogs: async (limit = 50, skip = 0) => {
    const res = await fetch(`${BACKEND_URL}/api/logs?limit=${limit}&skip=${skip}`, {
      headers: await authHeaders(),
    });
    if (!res.ok) return [];
    return res.json();
  },

  // AI
  analyzeImage: async (imageBase64: string) => {
    const res = await fetch(`${BACKEND_URL}/api/ai/analyze-image`, {
      method: 'POST', headers: await authHeaders(), body: JSON.stringify({ image: imageBase64 }),
    });
    if (!res.ok) throw new Error('Analysis failed');
    return res.json();
  },

  transcribeAudio: async (audioUri: string) => {
    const formData = new FormData();
    formData.append('file', { uri: audioUri, name: 'recording.m4a', type: 'audio/m4a' } as any);
    const token = await getToken();
    const res = await fetch(`${BACKEND_URL}/api/ai/transcribe`, {
      method: 'POST',
      headers: token ? { 'Authorization': `Bearer ${token}` } : {},
      body: formData,
    });
    if (!res.ok) throw new Error('Transcription failed');
    return res.json();
  },

  // User settings
  updateSettings: async (data: any) => {
    const res = await fetch(`${BACKEND_URL}/api/user/settings`, {
      method: 'PUT', headers: await authHeaders(), body: JSON.stringify(data),
    });
    return res.json();
  },

  // Categories
  getCategories: async () => {
    const res = await fetch(`${BACKEND_URL}/api/categories`);
    return res.json();
  },
};
