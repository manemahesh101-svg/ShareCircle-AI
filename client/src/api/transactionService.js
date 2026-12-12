import api from './axios';

export async function fetchBorrowedTransactions(params = {}) {
  const res = await api.get('/transactions/borrowed', { params });
  return res.data;
}

export async function fetchLentTransactions(params = {}) {
  const res = await api.get('/transactions/lent', { params });
  return res.data;
}

export async function fetchActiveTransactions(params = {}) {
  const res = await api.get('/transactions/active', { params });
  return res.data;
}

export async function fetchTransactionHistory(params = {}) {
  const res = await api.get('/transactions/history', { params });
  return res.data;
}

export async function fetchTransactionById(id) {
  const res = await api.get(`/transactions/${id}`);
  return res.data?.transaction;
}

export async function requestTransactionReturn(id) {
  const res = await api.patch(`/transactions/${id}/request-return`);
  return res.data?.transaction;
}

export async function confirmTransactionReturn(id) {
  const res = await api.patch(`/transactions/${id}/confirm-return`);
  return res.data?.transaction;
}

export async function cancelTransaction(id) {
  const res = await api.patch(`/transactions/${id}/cancel`);
  return res.data?.transaction;
}
