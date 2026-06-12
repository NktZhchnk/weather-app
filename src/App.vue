<!-- src/App.vue -->
<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import WeatherWidget from "./components/WeatherWidget.vue";
import Modal from "./components/Modal.vue";
import type { FavoriteCity } from "./types/weather";
import { weatherService } from "./servicese/weatherService";

// Типи вкладок
type Tab = "main" | "favorites";
const activeTab = ref<Tab>("main");

// Стан для блоків на Головній сторінці
interface WeatherBlock {
  id: string;
  city: {
    name: string;
    lat: number;
    lon: number;
    country: string;
  } | null;
}

// Стан мови інтерфейсу (п. 12 ТЗ)
const currentLang = ref<"uk" | "en">("uk");

const toggleLang = () => {
  currentLang.value = currentLang.value === "uk" ? "en" : "uk";
};

// Словник із перекладами для всіх елементів App.vue (п. 12 ТЗ)
const t = computed(() => {
  return {
    uk: {
      mainTab: "Головна",
      favTab: "Обране",
      addBlock: "+ Додати блок",
      themeLight: "☀️ Світла",
      themeDark: "🌙 Темна",
      emptyFavorites:
        "У вас немає обраних міст. Додайте їх на головній сторінці за допомогою іконки зірочки ⭐",
      modalDeleteTitle: "Видалення блоку",
      modalDeleteText: "Ви дійсно бажаєте видалити цей віджет погоди?",
      modalLimitTitle: "Перевищено ліміт",
      modalLimitTextPre: "Для додавання видаліть місто",
      modalLimitTextPost: ", тому що максимум 5 міст в обраному.",
    },
    en: {
      mainTab: "Main",
      favTab: "Favorites",
      addBlock: "+ Add Block",
      themeLight: "☀️ Light",
      themeDark: "🌙 Dark",
      emptyFavorites:
        "You have no favorite cities. Add them on the main page using the star icon ⭐",
      modalDeleteTitle: "Delete Block",
      modalDeleteText: "Are you sure you want to delete this weather widget?",
      modalLimitTitle: "Limit Exceeded",
      modalLimitTextPre: "To add a new city, please delete",
      modalLimitTextPost: " because the maximum is 5 cities in favorites.",
    },
  }[currentLang.value];
});

// Ініціалізуємо перший блок із порожнім містом
const mainBlocks = ref<WeatherBlock[]>([
  { id: crypto.randomUUID(), city: null },
]);

// Функція додавання нового блоку
const addMainBlock = () => {
  if (mainBlocks.value.length < 5) {
    mainBlocks.value.push({ id: crypto.randomUUID(), city: null });
  }
};

const updateBlockCity = (
  blockId: string,
  cityData: { name: string; lat: number; lon: number; country: string } | null,
) => {
  const block = mainBlocks.value.find((b) => b.id === blockId);
  if (block) {
    block.city = cityData;
    saveMainBlocks();
  }
};

// Стан для Обраних міст
const favorites = ref<FavoriteCity[]>([]);

onMounted(async () => {
  const savedFavs = localStorage.getItem("weather_favorites");
  if (savedFavs) {
    favorites.value = JSON.parse(savedFavs);
  }

  const savedBlocks = localStorage.getItem("weather_main_blocks");
  if (savedBlocks) {
    mainBlocks.value = JSON.parse(savedBlocks);
  } else {
    const ipLocation = await weatherService.getCityByIP();
    if (ipLocation && mainBlocks.value.length > 0) {
      mainBlocks.value[0].city = {
        name: ipLocation.name,
        lat: ipLocation.lat,
        lon: ipLocation.lon,
        country: "",
      };
      saveMainBlocks();
    }
  }
});

const saveMainBlocks = () => {
  localStorage.setItem("weather_main_blocks", JSON.stringify(mainBlocks.value));
};

const saveFavorites = () => {
  localStorage.setItem("weather_favorites", JSON.stringify(favorites.value));
};

// Стан для модалки ліміту обраного
const isLimitModalOpen = ref(false);
const firstFavoriteCityName = ref("");
const pendingCityToAddToFavorite = ref<{
  name: string;
  lat: number;
  lon: number;
  country: string;
} | null>(null);

// Додавання/Видалення з обраного
const toggleFavorite = (cityData: {
  name: string;
  lat: number;
  lon: number;
  country: string;
}) => {
  const index = favorites.value.findIndex(
    (c) => c.lat === cityData.lat && c.lon === cityData.lon,
  );

  if (index >= 0) {
    favorites.value.splice(index, 1);
    saveFavorites();
  } else {
    if (favorites.value.length >= 5) {
      firstFavoriteCityName.value = favorites.value[0].name;
      pendingCityToAddToFavorite.value = cityData;
      isLimitModalOpen.value = true;
      return;
    }
    favorites.value.push({
      id: crypto.randomUUID(),
      ...cityData,
    });
    saveFavorites();
  }
};

const confirmReplaceFavorite = () => {
  if (favorites.value.length > 0 && pendingCityToAddToFavorite.value) {
    favorites.value.shift();
    favorites.value.push({
      id: crypto.randomUUID(),
      ...pendingCityToAddToFavorite.value,
    });
    saveFavorites();
  }
  isLimitModalOpen.value = false;
  pendingCityToAddToFavorite.value = null;
};

// Логіка видалення блоків на головній
const isDeleteModalOpen = ref(false);
const blockIdToDelete = ref<string | null>(null);

const requestDeleteBlock = (id: string) => {
  blockIdToDelete.value = id;
  isDeleteModalOpen.value = true;
};

const confirmDeleteBlock = () => {
  if (blockIdToDelete.value && mainBlocks.value.length > 1) {
    mainBlocks.value = mainBlocks.value.filter(
      (b) => b.id !== blockIdToDelete.value,
    );
    saveMainBlocks();
  }
  isDeleteModalOpen.value = false;
};

// Тема
const isDarkMode = ref(false);
const toggleTheme = () => {
  isDarkMode.value = !isDarkMode.value;
  document.documentElement.className = isDarkMode.value ? "theme-dark" : "";
};
</script>

<template>
  <div class="container">
    <header class="header">
      <h1>Weather App</h1>
      <div class="header-actions">
        <!-- Навігація між вкладками (Локалізовано) -->
        <nav class="tabs-nav">
          <button
            :class="{ active: activeTab === 'main' }"
            @click="activeTab = 'main'"
          >
            {{ t.mainTab }}
          </button>
          <button
            :class="{ active: activeTab === 'favorites' }"
            @click="activeTab = 'favorites'"
          >
            {{ t.favTab }} ({{ favorites.length }})
          </button>
        </nav>

        <!-- Кнопка зміни теми (Локалізовано) -->
        <button class="theme-toggle" @click="toggleTheme">
          {{ isDarkMode ? t.themeLight : t.themeDark }}
        </button>

        <!-- Кнопка зміни мови зі стилями -->
        <button @click="toggleLang" class="lang-btn">
          {{ currentLang === "uk" ? "EN" : "UK" }}
        </button>
      </div>
    </header>

    <!-- ВКЛАДКА 1: ГОЛОВНА СТОРІНКА -->
    <main v-if="activeTab === 'main'" class="widgets-grid">
      <div v-for="block in mainBlocks" :key="block.id">
        <WeatherWidget
          :block-id="block.id"
          :can-delete="mainBlocks.length > 1"
          :favorites-list="favorites"
          :preselected-city="block.city"
          :lang="currentLang"
          @update-city="(cityData) => updateBlockCity(block.id, cityData)"
          @delete="requestDeleteBlock(block.id)"
          @toggle-favorite="toggleFavorite"
        />
      </div>

      <button
        v-if="mainBlocks.length < 5"
        class="add-block-btn"
        @click="addMainBlock"
      >
        <span>{{ t.addBlock }}</span>
      </button>
    </main>

    <!-- ВКЛАДКА 2: ОБРАНЕ -->
    <main v-else class="widgets-grid">
      <div v-if="favorites.length === 0" class="empty-favorites">
        <p>{{ t.emptyFavorites }}</p>
      </div>

      <div v-for="fav in favorites" :key="fav.id">
        <WeatherWidget
          :block-id="fav.id"
          :can-delete="false"
          :preselected-city="fav"
          :favorites-list="favorites"
          :is-favorites-tab="true"
          :lang="currentLang"
          @toggle-favorite="toggleFavorite"
        />
      </div>
    </main>

    <!-- МОДАЛКА 1: ПІДТВЕРДЖЕННЯ ВИДАЛЕННЯ БЛОКУ -->
    <Modal
      :is-open="isDeleteModalOpen"
      :title="t.modalDeleteTitle"
      @close="isDeleteModalOpen = false"
      @confirm="confirmDeleteBlock"
    >
      <p>{{ t.modalDeleteText }}</p>
    </Modal>

    <!-- МОДАЛКА 2: КРИТЕРІЙ ТЗ ПРО ПЕРЕВИЩЕННЯ ЛІМІТУ ОБРАНОГО -->
    <Modal
      :is-open="isLimitModalOpen"
      :title="t.modalLimitTitle"
      @close="isLimitModalOpen = false"
      @confirm="confirmReplaceFavorite"
    >
      <p>
        {{ t.modalLimitTextPre }} <b>{{ firstFavoriteCityName }}</b
        >{{ t.modalLimitTextPost }}
      </p>
    </Modal>
  </div>
</template>

<style scoped>
.container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 20px 16px;
}

.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 30px;
  gap: 16px;
}

.header h1 {
  font-size: 1.8rem;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 16px;
}

.tabs-nav {
  display: flex;
  background: var(--card-bg);
  border: 1px solid var(--border-color);
  padding: 4px;
  border-radius: 8px;
}

.tabs-nav button {
  padding: 6px 16px;
  border: none;
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
  font-weight: 500;
  border-radius: 6px;
  transition: var(--transition);
  white-space: nowrap;
}

.tabs-nav button.active {
  background: var(--accent-color);
  color: white;
}

.widgets-grid {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.add-block-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: transparent;
  border: 2px dashed var(--border-color);
  color: var(--text-muted);
  border-radius: 12px;
  cursor: pointer;
  font-size: 1.1rem;
  transition: var(--transition);
}

.add-block-btn:hover {
  border-color: var(--accent-color);
  color: var(--accent-color);
}

.theme-toggle {
  padding: 8px 16px;
  cursor: pointer;
  background: var(--card-bg);
  color: var(--text-color);
  border: 1px solid var(--border-color);
  border-radius: 8px;
  white-space: nowrap;
  transition: var(--transition);
}

.theme-toggle:hover {
  border-color: var(--accent-color);
}

/* СТИЛІ ДЛЯ КНОПКИ МОВИ (ЕН / УК) */
.lang-btn {
  padding: 8px 16px;
  cursor: pointer;
  background: var(--card-bg);
  color: var(--text-color);
  border: 1px solid var(--border-color);
  border-radius: 8px;
  font-weight: 600;
  white-space: nowrap;
  transition: var(--transition);
}

.lang-btn:hover {
  border-color: var(--accent-color);
  color: var(--accent-color);
}

.empty-favorites {
  text-align: center;
  padding: 40px 20px;
  background: var(--card-bg);
  border-radius: 12px;
  border: 1px solid var(--border-color);
  color: var(--text-muted);
}

/* --- МЕДІАЗАПИТИ ДЛЯ МОБІЛЬНИХ СТОРІНОК --- */
@media (max-width: 640px) {
  .header {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    margin-bottom: 20px;
  }

  .header h1 {
    font-size: 1.6rem;
  }

  .header-actions {
    width: 100%;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap; /* Захист від випадання кнопок на маленьких екранах */
  }

  .tabs-nav button {
    padding: 6px 12px;
    font-size: 0.9rem;
  }

  .theme-toggle,
  .lang-btn {
    padding: 6px 12px;
    font-size: 0.9rem;
  }
}

@media (max-width: 410px) {
  .header-actions {
    display: grid;
    grid-template-columns: 1fr 1fr;
    width: 100%;
  }
  .tabs-nav {
    grid-column: span 2;
    justify-content: center;
  }
}
</style>
