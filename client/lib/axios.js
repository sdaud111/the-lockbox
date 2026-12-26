import axios from "axios";
import { API_URL } from "./env";

const api = API_URL
  ? axios.create({
      baseURL: `${API_URL}/api`,
      timeout: 15000,
      withCredentials: true,
    })
  : null;

export default api;
