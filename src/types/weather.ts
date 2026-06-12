// src/types/weather.ts

// Тип для іконки та опису погоди
export interface WeatherCondition {
  id: number;
  main: string;
  description: string;
  icon: string;
}

// Поточна погода (основний об'єкт)
export interface CurrentWeatherData {
  name: string;
  weather: WeatherCondition[];
  main: {
    temp: number;
    feels_like: number;
    humidity: number;
    pressure: number;
  };
  wind: {
    speed: number;
  };
  dt: number;
  sys?: { country: string };
}
export interface CitySuggestion {
  name: string;
  local_names?: Record<string, string>;
  lat: number;
  lon: number;
  country: string;
  state?: string;
}
// Точка прогнозу в масиві на 5 днів / 3 години
export interface ForecastItem {
  dt: number;
  main: {
    temp: number;
    feels_like: number;
    temp_min: number;
    temp_max: number;
    pressure: number;
    humidity: number;
  };
  weather: WeatherCondition[];
  wind: {
    speed: number;
  };
  dt_txt: string;
}

// Повна відповідь від Forecast API
export interface ForecastResponse {
  list: ForecastItem[];
  city: {
    name: string;
    country: string;
  };
}

// src/types/weather.ts
export interface FavoriteCity {
  id: string; // унікальний id для рендерингу
  name: string; // назва міста
  lat: number; // координати для запитів погоди
  lon: number;
  country: string;
}
