import api from './axios';

export async function uploadItemImages(files, onProgress) {
  const formData = new FormData();
  files.forEach((file) => {
    formData.append('images', file);
  });

  const res = await api.post('/items/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: (progressEvent) => {
      if (!onProgress || !progressEvent.total) return;
      const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
      onProgress(percent);
    },
  });

  return res.data?.images || [];
}

export async function fetchItems(params = {}) {
  const res = await api.get('/items', { params });
  return res.data;
}

export async function fetchMyItems(params = {}) {
  const res = await api.get('/items/my', { params });
  return res.data;
}

export async function fetchItemById(id) {
  const res = await api.get(`/items/${id}`);
  return res.data?.item;
}

export async function createItem(payload) {
  const res = await api.post('/items', payload);
  return res.data?.item;
}

export async function updateItem(id, payload) {
  const res = await api.put(`/items/${id}`, payload);
  return res.data?.item;
}

export async function toggleItemStatus(id, status) {
  const res = await api.patch(`/items/${id}/status`, status ? { status } : {});
  return res.data?.item;
}

export async function updateItemAvailability(id, payload) {
  const res = await api.patch(`/items/${id}/availability`, payload);
  return res.data?.item;
}

export async function deleteItem(id) {
  const res = await api.delete(`/items/${id}`);
  return res.data;
}
