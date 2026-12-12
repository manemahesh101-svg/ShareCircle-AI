import api from './axios';

export async function submitReview(payload) {
  const res = await api.post('/reviews', payload);
  return res.data?.review;
}

export async function fetchUserReviews(userId, params = {}) {
  const res = await api.get(`/reviews/user/${userId}`, { params });
  return res.data;
}

export async function fetchMyReviews(params = {}) {
  const res = await api.get('/reviews/my', { params });
  return res.data;
}
