// src/services/weatherService.ts
import axios from 'axios';
import type { CurrentWeatherData, ForecastResponse, CitySuggestion } from '../types/weather';

const API_KEY = import.meta.env.VITE_OPENWEATHER_API_KEY; 
const BASE_URL = 'https://api.openweathermap.org';

const apiClient = axios.create({
  baseURL: BASE_URL,
  params: {
    appid: API_KEY,
  },
});

export const weatherService = {
  // Новий метод для визначення локації користувача за IP (п. 10 ТЗ)
  async getCityByIP(): Promise<{ name: string; lat: number; lon: number } | null> {
    try {
      // Використовуємо безкоштовне апі без ключів реєстрації
      const response = await axios.get('https://ipapi.co/json/');
      if (response.data && response.data.city && response.data.latitude && response.data.longitude) {
        return {
          name: response.data.city,
          lat: response.data.latitude,
          lon: response.data.longitude
        };
      }
      return null;
    } catch (error) {
      console.error('Помилка визначення локації за IP:', error);
      return null;
    }
  },

  async searchCities(query: string, lang: 'uk' | 'en' = 'uk'): Promise<CitySuggestion[]> {
    if (!query.trim()) return [];
    const response = await apiClient.get<CitySuggestion[]>('/geo/1.0/direct', {
      params: { q: query, limit: 5 },
    });
    return response.data;
  },

  async getCurrentWeather(lat: number, lon: number, lang: 'uk' | 'en' = 'uk'): Promise<CurrentWeatherData> {
    const response = await apiClient.get<CurrentWeatherData>('/data/2.5/weather', {
      params: { lat, lon, units: 'metric', lang },
    });
    return response.data;
  },

  async getForecast(lat: number, lon: number, lang: 'uk' | 'en' = 'uk'): Promise<ForecastResponse> {
    const response = await apiClient.get<ForecastResponse>('/data/2.5/forecast', {
      params: { lat, lon, units: 'metric', lang },
    });
    return response.data;
  }
};