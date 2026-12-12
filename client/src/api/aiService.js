import api from './axios';

export async function matchItems(payload) {
  const res = await api.post('/ai/match', payload);
  return res.data;
}

export async function fetchRecommendations(params = {}) {
  const res = await api.get('/ai/recommendations', { params });
  return res.data;
}
