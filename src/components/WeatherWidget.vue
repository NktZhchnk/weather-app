<script setup lang="ts">
import { ref, watch, onMounted, computed } from "vue";
import { weatherService } from "../servicese/weatherService";
import type {
  CurrentWeatherData,
  ForecastItem,
  CitySuggestion,
  FavoriteCity,
} from "../types/weather";
import WeatherChart from "./WeatherChart.vue";

const props = defineProps<{
  blockId: string;
  canDelete: boolean;
  favoritesList: FavoriteCity[];
  preselectedCity?: FavoriteCity | null; // Місто, якщо блок вбудований у вкладку Обране або збережений на Головній
  isFavoritesTab?: boolean; // Чи ми на вкладці обраного
  lang: "uk" | "en";
}>();

const t = computed(() => {
  return {
    uk: {
      placeholder: "Введіть назву міста (наприклад: Київ)...",
      loading: "Завантаження погоди...",
      feelsLike: "Відчувається як:",
      humidity: "Вологість:",
      wind: "Вітер:",
      pressure: "Тиск:",
      chartTitle: "Прогноз погоди",
      day: "День",
      week: "Тиждень",
      windUnit: "м/с",
      pressureUnit: "гПа",
      error: "Не вдалося завантажити дані погоди.",
    },
    en: {
      placeholder: "Enter city name (e.g. London)...",
      loading: "Loading weather...",
      feelsLike: "Feels like:",
      humidity: "Humidity:",
      wind: "Wind:",
      pressure: "Pressure:",
      chartTitle: "Weather Forecast",
      day: "Day",
      week: "Week",
      windUnit: "m/s",
      pressureUnit: "hPa",
      error: "Failed to load weather data.",
    },
  }[props.lang];
});

const emit = defineEmits<{
  (e: "delete"): void;
  (
    e: "toggle-favorite",
    cityData: { name: string; lat: number; lon: number; country: string },
  ): void;
  (
    e: "update-city",
    cityData: {
      name: string;
      lat: number;
      lon: number;
      country: string;
    } | null,
  ): void;
}>();

// Ініціалізуємо інпут назвою міста, якщо воно вже було обране раніше
const searchQuery = ref(
  props.preselectedCity
    ? `${props.preselectedCity.name}, ${props.preselectedCity.country}`
    : "",
);
const suggestions = ref<CitySuggestion[]>([]);
const selectedCity = ref<CitySuggestion | FavoriteCity | null>(
  props.preselectedCity || null,
);
const currentWeather = ref<CurrentWeatherData | null>(null);
const forecastList = ref<ForecastItem[]>([]);
const isLoading = ref(false);
const errorMsg = ref("");

// Режим відображення графіка: 'day' (доба) або 'week' (тиждень) (п. 9 ТЗ)
const chartMode = ref<"day" | "week">("day");

// Обчислювальний масив для графіка (п. 9 ТЗ)
const filteredChartData = computed(() => {
  if (chartMode.value === "day") {
    // Для дня залишаємо як було: перші 8 точок (24 години)
    return forecastList.value.slice(0, 8);
  } else {
    // ДЛЯ НА 5 ДНІВ: Рахуємо середню температуру за кожен день
    const groups: {
      [key: string]: { temps: number[]; dt: number; items: any[] };
    } = {};

    forecastList.value.forEach((item) => {
      // Отримуємо дату у форматі YYYY-MM-DD, щоб групувати точки за днями
      const dateStr = new Date(item.dt * 1000).toISOString().split("T")[0];

      if (!groups[dateStr]) {
        groups[dateStr] = {
          temps: [],
          dt: item.dt, // Зберігаємо timestamp для підпису осі X
          items: [],
        };
      }
      // Збираємо всі температури за цей конкретний день
      groups[dateStr].temps.push(item.main.temp);
      groups[dateStr].items.push(item);
    });

    // Перетворюємо згрупований об'єкт назад у масив для графіка
    return Object.keys(groups).map((dateStr) => {
      const dayData = groups[dateStr];
      // Рахуємо середнє арифметичне значення температури за день
      const sum = dayData.temps.reduce((acc, t) => acc + t, 0);
      const avgTemp = sum / dayData.temps.length;

      // Повертаємо об'єкт у форматі, схожому на OpenWeather, щоб графік не зламався
      return {
        dt: dayData.dt,
        main: {
          temp: avgTemp, // Наша середня температура за день
        },
        // Беремо іконку та опис з середини дня (наприклад, з обідньої точки), щоб графік мав красиві прев'ю
        weather: dayData.items[Math.floor(dayData.items.length / 2)]
          ?.weather || [{ description: "", icon: "" }],
      };
    });
  }
});

// Перевірка: чи є це конкретне вибране місто в обраному загалом
const isCurrentlyFavorite = computed(() => {
  if (!selectedCity.value) return false;
  return props.favoritesList.some(
    (c) =>
      c.lat === selectedCity.value!.lat && c.lon === selectedCity.value!.lon,
  );
});

let debounceTimeout: ReturnType<typeof setTimeout> | null = null;

// Перезавантажуємо дані при зміні мови в шапці (п. 12 ТЗ)
watch(
  () => props.lang,
  () => {
    if (selectedCity.value) {
      fetchWeatherData();
    }
  },
);

watch(searchQuery, (newQuery) => {
  if (debounceTimeout) clearTimeout(debounceTimeout);
  if (!newQuery.trim() || selectedCity.value) {
    suggestions.value = [];
    return;
  }
  debounceTimeout = setTimeout(async () => {
    try {
      suggestions.value = await weatherService.searchCities(
        newQuery,
        props.lang,
      );
    } catch (err) {
      console.error("Помилка автокомпліту:", err);
    }
  }, 400);
});

// Залишаємо ТІЛЬКИ ОДИН екземпляр методів з правильним emit
const selectCity = async (city: CitySuggestion) => {
  selectedCity.value = city;
  searchQuery.value = `${city.name}, ${city.country}`;
  suggestions.value = [];

  // Емітимо дані міста в App.vue, щоб вони не зникли при зміні вкладок
  emit("update-city", {
    name: city.name,
    lat: city.lat,
    lon: city.lon,
    country: city.country,
  });

  await fetchWeatherData();
};

const resetSearch = () => {
  selectedCity.value = null;
  searchQuery.value = "";
  currentWeather.value = null;
  forecastList.value = [];

  // Повідомляємо App.vue, що блок знову порожній
  emit("update-city", null);
};

const fetchWeatherData = async () => {
  if (!selectedCity.value) return;
  isLoading.value = true;
  errorMsg.value = "";
  try {
    const [weatherData, forecastData] = await Promise.all([
      weatherService.getCurrentWeather(
        selectedCity.value.lat,
        selectedCity.value.lon,
        props.lang,
      ),
      weatherService.getForecast(
        selectedCity.value.lat,
        selectedCity.value.lon,
        props.lang,
      ),
    ]);
    currentWeather.value = weatherData;
    forecastList.value = forecastData.list;
  } catch (err) {
    errorMsg.value = t.value.error;
    console.error(err);
  } finally {
    isLoading.value = false;
  }
};

// Обробка кліку на зірочку
const handleFavoriteClick = () => {
  if (!selectedCity.value || !currentWeather.value) return;

  emit("toggle-favorite", {
    name: currentWeather.value.name,
    lat: selectedCity.value.lat,
    lon: selectedCity.value.lon,
    country:
      currentWeather.value.sys?.country ||
      (selectedCity.value as CitySuggestion).country ||
      "",
  });
};

// Якщо місто передане заздалегідь, одразу робимо запит при монтуванні (працює для обох вкладок)
onMounted(() => {
  if (props.preselectedCity) {
    fetchWeatherData();
  }
});
</script>

<template>
  <div class="weather-widget" :class="{ 'is-fav': isCurrentlyFavorite }">
    <button
      v-if="canDelete && !isFavoritesTab"
      class="delete-widget-btn"
      @click="emit('delete')"
    >
      ✕
    </button>

    <div v-if="!isFavoritesTab" class="search-container">
      <div class="input-wrapper">
        <input
          v-model="searchQuery"
          type="text"
          :placeholder="t.placeholder"
          class="search-input"
          :disabled="isLoading"
        />
        <button v-if="selectedCity" class="clear-btn" @click="resetSearch">
          ✕
        </button>
      </div>

      <ul v-if="suggestions.length > 0" class="suggestions-list">
        <li
          v-for="(suggestion, idx) in suggestions"
          :key="idx"
          @click="selectCity(suggestion)"
        >
          <span class="city-name">{{ suggestion.name }}</span>
          <span class="city-region"
            >{{ suggestion.state ? `${suggestion.state}, ` : ""
            }}{{ suggestion.country }}</span
          >
        </li>
      </ul>
    </div>

    <div v-if="isLoading" class="preloader">
      <div class="spinner"></div>
      <p>{{ t.loading }}</p>
    </div>

    <div v-if="errorMsg" class="error-message">{{ errorMsg }}</div>

    <div v-if="currentWeather && !isLoading" class="weather-card">
      <div class="card-main">
        <div class="main-info">
          <div class="title-with-fav">
            <h2>{{ currentWeather.name }}</h2>
            <button
              class="fav-btn"
              :class="{ active: isCurrentlyFavorite }"
              @click="handleFavoriteClick"
            >
              {{ isCurrentlyFavorite ? "★" : "☆" }}
            </button>
          </div>

          <p class="weather-desc">
            {{ currentWeather.weather[0].description }}
          </p>
          <div class="temp-box">
            <span class="temperature"
              >{{ Math.round(currentWeather.main.temp) }}°C</span
            >
            <img
              :src="`https://openweathermap.org/img/wn/${currentWeather.weather[0].icon}@2x.png`"
              :alt="currentWeather.weather[0].description"
              class="weather-icon"
            />
          </div>
        </div>

        <div class="card-details">
          <div class="detail-item">
            <span class="label">{{ t.feelsLike }}</span
            ><span class="value"
              >{{ Math.round(currentWeather.main.feels_like) }}°C</span
            >
          </div>
          <div class="detail-item">
            <span class="label">{{ t.humidity }}</span
            ><span class="value">{{ currentWeather.main.humidity }}%</span>
          </div>
          <div class="detail-item">
            <span class="label">{{ t.wind }}</span
            ><span class="value"
              >{{ currentWeather.wind.speed }} {{ t.windUnit }}</span
            >
          </div>
          <div class="detail-item">
            <span class="label">{{ t.pressure }}</span
            ><span class="value"
              >{{ currentWeather.main.pressure }} {{ t.pressureUnit }}</span
            >
          </div>
        </div>
      </div>

      <!-- Секція графіка з перемикачем День / Тиждень (п. 9 ТЗ) -->
      <div class="widget-chart-section">
        <div class="chart-header">
          <h3>{{ t.chartTitle }}</h3>
          <div class="chart-tabs">
            <button
              :class="{ active: chartMode === 'day' }"
              @click="chartMode = 'day'"
            >
              {{ t.day }}
            </button>
            <button
              :class="{ active: chartMode === 'week' }"
              @click="chartMode = 'week'"
            >
              {{ t.week }}
            </button>
          </div>
        </div>

        <WeatherChart
          v-if="filteredChartData.length > 0"
          :forecast-data="filteredChartData"
          :mode="chartMode"
        />
      </div>
    </div>
  </div>
</template>

<!-- Стили (style scoped) остаются без изменений как в твоем исходном коде -->

<style scoped>
.weather-widget {
  position: relative;
  background: var(--card-bg);
  border: 1px solid var(--border-color);
  border-radius: 16px;
  padding: 24px;
  box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
  transition: var(--transition);
}

.delete-widget-btn {
  position: absolute;
  top: 16px;
  right: 16px;
  background: transparent;
  border: none;
  color: var(--text-muted);
  cursor: pointer;
  font-size: 1.2rem;
  padding: 4px;
  z-index: 10;
}

.delete-widget-btn:hover {
  color: #ef4444;
}

.search-container {
  position: relative;
  max-width: 500px;
  margin-bottom: 20px;
}

.input-wrapper {
  position: relative;
  display: flex;
  align-items: center;
}

.search-input {
  width: 100%;
  padding: 12px 40px 12px 16px;
  border: 1px solid var(--border-color);
  border-radius: 8px;
  background: var(--bg-color);
  color: var(--text-color);
  font-size: 1rem;
  outline: none;
  transition: var(--transition);
}

.search-input:focus {
  border-color: var(--accent-color);
  box-shadow: 0 0 0 2px rgba(59, 130, 246, 0.2);
}

.clear-btn {
  position: absolute;
  right: 12px;
  background: transparent;
  border: none;
  color: var(--text-muted);
  cursor: pointer;
}

.suggestions-list {
  position: absolute;
  top: 100%;
  left: 0;
  width: 100%;
  background: var(--card-bg);
  border: 1px solid var(--border-color);
  border-radius: 8px;
  margin-top: 4px;
  padding: 0;
  list-style: none;
  max-height: 200px;
  overflow-y: auto;
  z-index: 100;
  box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1);
}

.suggestions-list li {
  padding: 10px 16px;
  cursor: pointer;
  display: flex;
  justify-content: space-between;
  transition: background 0.2s;
}

.suggestions-list li:hover {
  background: var(--bg-color);
}

.city-name {
  font-weight: 500;
}

.city-region {
  font-size: 0.85rem;
  color: var(--text-muted);
}

.preloader {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 30px 0;
}

.spinner {
  width: 40px;
  height: 40px;
  border: 4px solid var(--border-color);
  border-top-color: var(--accent-color);
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.error-message {
  color: #ef4444;
  padding: 12px;
  background: rgba(239, 68, 68, 0.1);
  border-radius: 8px;
  margin-bottom: 20px;
}

.weather-card {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.card-main {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
}

.main-info h2 {
  font-size: 2rem;
  margin-bottom: 4px;
}

.weather-desc {
  color: var(--text-muted);
  text-transform: capitalize;
  margin-bottom: 12px;
}

.temp-box {
  display: flex;
  align-items: center;
  gap: 16px;
}

.temperature {
  font-size: 3.5rem;
  font-weight: bold;
}

.weather-icon {
  width: 70px;
  height: 70px;
}

.card-details {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  background: var(--bg-color);
  padding: 16px;
  border-radius: 12px;
  align-content: center;
}

.detail-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.detail-item .label {
  font-size: 0.85rem;
  color: var(--text-muted);
}

.detail-item .value {
  font-size: 1.1rem;
  font-weight: 600;
}

.widget-chart-section h3 {
  font-size: 1.1rem;
  margin-bottom: 12px;
}

.weather-widget.is-fav {
  border-color: var(--accent-color);
  box-shadow: 0 4px 12px rgba(59, 130, 246, 0.15);
}

.title-with-fav {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 4px;
  padding-right: 24px; /* Залишаємо місце, щоб назва міста на мобілці не наповзала на хрестик видалення */
}

.fav-btn {
  background: transparent;
  border: none;
  font-size: 1.6rem;
  cursor: pointer;
  color: var(--text-muted);
  line-height: 1;
  transition: transform 0.2s;
}

.fav-btn:hover {
  transform: scale(1.2);
}

.fav-btn.active {
  color: #f59e0b;
}
/* Стилі для заголовка та табів графіка */
.chart-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 12px;
  margin-bottom: 8px;
}

.chart-header h3 {
  font-size: 1.1rem;
  margin: 0;
}

.chart-tabs {
  display: flex;
  background: var(--bg-color);
  padding: 2px;
  border-radius: 6px;
  border: 1px solid var(--border-color);
}

.chart-tabs button {
  padding: 4px 12px;
  font-size: 0.85rem;
  border: none;
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
  border-radius: 4px;
  font-weight: 500;
  transition: var(--transition);
}

.chart-tabs button.active {
  background: var(--accent-color);
  color: white;
}
/* --- МЕДІАЗАПИТ ДЛЯ МОБІЛЬНИХ ПРИСТРОЇВ --- */
@media (max-width: 670px) {
  .weather-widget {
    padding: 16px; /* Зменшуємо внутрішні падінги віджета */
  }

  .search-container {
    max-width: 100%; /* Пошук займає всю ширину */
  }

  .card-main {
    grid-template-columns: 1fr; /* Перебудовуємо інформацію в один стовпчик */
    gap: 16px;
  }
  .search-input {
    width: 85%;
  }
  .clear-btn {
    position: relative;
    right: 30px;
  }
  .main-info h2 {
    font-size: 1.6rem; /* Трохи менший шрифт для назви міста */
  }

  .temperature {
    font-size: 2.8rem; /* Зменшуємо розмір цифр температури */
  }

  .weather-icon {
    width: 60px;
    height: 60px;
  }

  .card-details {
    padding: 12px;
    gap: 10px;
  }

  .detail-item .value {
    font-size: 1rem;
  }

  /* Адаптація кнопок графіка для телефонів */
  .chart-header {
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
  }
  .chart-tabs {
    width: 100%;
  }
  .chart-tabs button {
    flex: 1;
    text-align: center;
  }
}
</style>
