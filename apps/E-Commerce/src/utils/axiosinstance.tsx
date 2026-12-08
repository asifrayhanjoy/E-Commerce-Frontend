import axios from "axios";
import { useAuthStore } from "@/store/useAuthStor";

const normalizeApiRoot = (url: string) =>
  url.replace(/\/$/, "").replace(/\/api\/v1\/?$/, "");

const configuredApiBaseUrl = normalizeApiRoot(
  process.env.NEXT_PUBLIC_API_URL ||
    process.env.NEXT_PUBLIC_SERVER_URI ||
    process.env.API_GATEWAY_URL ||
    ""
);
const apiBaseUrl =
  typeof window === "undefined" ? configuredApiBaseUrl : "";
const chatApiBaseURL = normalizeApiRoot(
  process.env.NEXT_PUBLIC_CHAT_API_URL || process.env.CHATTING_SERVICE_URL || ""
);

const axiosInstance = axios.create({
  baseURL: apiBaseUrl,
  withCredentials: true,
});

axiosInstance.interceptors.request.use((config) => {
  const requestUrl = String(config.url || "");

  if (requestUrl.startsWith("/api/v1/chats")) {
    config.baseURL = typeof window === "undefined" ? chatApiBaseURL : "";
  }

  return config;
});

let isRefreshing = false;
let refreshSubscribers: (() => void)[] = [];

// Handle logout and prevent infinite loops
const handleLogout = () => {
  useAuthStore.getState().setLoggedIn(false);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("auth:session-expired"));
  }
};

// Handle adding a new access token to queued requests
const subscribeTokenRefresh = (callback: () => void) => {
  refreshSubscribers.push(callback);
};

// Execute queued requests after refresh
const onRefreshSuccess = () => {
  refreshSubscribers.forEach((callback) => callback());
  refreshSubscribers = [];
};

// Handle expired tokens and refresh logic
axiosInstance.interceptors.response.use((response) => response, async (error) => {
    const originalRequest = error.config;

    // prevent infinite retry loop
    if (error.response?.status === 401 && !originalRequest._retry) {
      if (isRefreshing) {
        return new Promise((resolve) => {
          subscribeTokenRefresh(() =>
            resolve(axiosInstance(originalRequest))
          );
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        await axios.post(
          `${apiBaseUrl}/api/v1/auth/refresh-token`,
          { role: "user" },
          {
            withCredentials: true,
          }
        );

        isRefreshing = false;
        onRefreshSuccess();

        return axiosInstance(originalRequest);
      } catch (error) {
        isRefreshing = false;
        refreshSubscribers = [];
        handleLogout();
        return Promise.reject(error);
      }
    }

    return Promise.reject(error);
  }
);

export default axiosInstance;
