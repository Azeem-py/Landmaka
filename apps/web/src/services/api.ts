import axios, { AxiosInstance, AxiosError, InternalAxiosRequestConfig } from 'axios';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:9009';

/**
 * Core configured Axios instance for Landmaka Web application.
 * Supports credentials (HTTP-only cookies), auth headers, and unified error handling.
 */
export const api: AxiosInstance = axios.create({
  baseURL: BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true,
  timeout: 30000,
});

// Request interceptor: attach bearer token or api key from localStorage if available (client-side)
api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('lm_token');
      const apiKey = localStorage.getItem('lm_api_key');

      if (token && !config.headers.Authorization) {
        config.headers.Authorization = `Bearer ${token}`;
      }
      if (apiKey && !config.headers['x-api-key']) {
        config.headers['x-api-key'] = apiKey;
      }
    }
    return config;
  },
  (error: AxiosError) => {
    return Promise.reject(error);
  }
);

// Response interceptor: extract server error message consistently
// Supports both legacy Nest shape ({ message, error, statusCode }) and the new
// envelope ({ success:false, code, message, details }).
api.interceptors.response.use(
  (response) => response,
  (error: AxiosError<{
    message?: string | string[];
    error?: string;
    statusCode?: number;
    code?: string;
    details?: Array<{ field?: string; message?: string }> | unknown;
  }>) => {
    let errorMessage = 'An unexpected error occurred. Please try again.';
    let code: string | undefined;
    let details: unknown;

    if (error.response?.data) {
      const data = error.response.data;
      if (typeof data.code === 'string') code = data.code;
      if (data.details !== undefined) details = data.details;
      if (Array.isArray(data.message)) {
        errorMessage = data.message.join(', ');
      } else if (typeof data.message === 'string') {
        errorMessage = data.message;
      } else if (data.error) {
        errorMessage = data.error;
      }
    } else if (error.message) {
      errorMessage = error.message;
    }

    // Attach human-readable normalized message to error
    const enhancedError = new Error(errorMessage) as Error & {
      status?: number;
      code?: string;
      details?: unknown;
      originalError?: AxiosError;
    };
    enhancedError.status = error.response?.status;
    enhancedError.code = code;
    enhancedError.details = details;
    enhancedError.originalError = error;

    return Promise.reject(enhancedError);
  }
);

export default api;
