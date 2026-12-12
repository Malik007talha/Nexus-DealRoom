import axios from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  withCredentials: true,
});

/** Turns any failure into an Error with a readable message, status and field details. */
api.interceptors.response.use(
  (res) => res,
  (err) => {
    const data = err.response?.data;
    const error = new Error(
      data?.message || (err.response ? 'Something went wrong' : 'Cannot reach the server. Check your connection.'),
    );
    error.status = err.response?.status;
    error.details = data?.details;
    return Promise.reject(error);
  },
);
