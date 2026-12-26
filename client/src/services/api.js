
import axios from "axios";

const api = axios.create({
  baseURL: "http://localhost:5000/api",
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("sharkwave_token");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  // Axios automatically sets multipart boundary for FormData.
  // Do not force application/json for file uploads.
  if (config.data instanceof FormData) {
    delete config.headers["Content-Type"];
  }

  return config;
});

export default api;
