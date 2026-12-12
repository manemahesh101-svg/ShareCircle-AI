import api from './axios';

export async function createBorrowRequest(payload) {
  const res = await api.post('/requests', payload);
  return res.data?.request;
}

export async function fetchSentRequests(params = {}) {
  const res = await api.get('/requests/sent', { params });
  return res.data;
}

export async function fetchReceivedRequests(params = {}) {
  const res = await api.get('/requests/received', { params });
  return res.data;
}

export async function fetchRequestById(id) {
  const res = await api.get(`/requests/${id}`);
  return res.data?.request;
}

export async function acceptBorrowRequest(id) {
  const res = await api.patch(`/requests/${id}/accept`);
  return res.data?.request;
}

export async function rejectBorrowRequest(id) {
  const res = await api.patch(`/requests/${id}/reject`);
  return res.data?.request;
}

export async function cancelBorrowRequest(id) {
  const res = await api.patch(`/requests/${id}/cancel`);
  return res.data?.request;
}
