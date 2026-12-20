import axios from "axios";
import { useEffect, useState } from "react";

const BACKEND_URL = (process.env.REACT_APP_BACKEND_URL || "").replace(/\/+$/, "");
const API = `${BACKEND_URL}/api`;

export const api = axios.create({ baseURL: API, timeout: 20000 });

export async function fetchJSON(path) {
  const { data } = await api.get(path);
  return data;
}

export function useFetch(path) {
  const [state, setState] = useState({ data: null, loading: true, error: null });
  useEffect(() => {
    let ok = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    fetchJSON(path)
      .then((d) => ok && setState({ data: d, loading: false, error: null }))
      .catch((e) => ok && setState({ data: null, loading: false, error: e }));
    return () => { ok = false; };
  }, [path]);
  return state;
}

export const adminApi = axios.create({ baseURL: API, timeout: 25000, withCredentials: true });

let refreshPromise = null;
adminApi.interceptors.response.use(
  (response) => response,
  async (error) => {
    const request = error.config;
    const status = error.response?.status;
    const url = String(request?.url || "");
    const isAuthEndpoint = /\/auth\/(login|refresh|logout)$/.test(url);
    if (status !== 401 || !request || request._retried || isAuthEndpoint) {
      return Promise.reject(error);
    }
    request._retried = true;
    try {
      if (!refreshPromise) {
        refreshPromise = axios.post(`${API}/auth/refresh`, null, {
          withCredentials: true,
          timeout: 15000,
        }).finally(() => { refreshPromise = null; });
      }
      await refreshPromise;
      return adminApi(request);
    } catch (refreshError) {
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("skylens:session-expired"));
      }
      return Promise.reject(refreshError);
    }
  },
);
