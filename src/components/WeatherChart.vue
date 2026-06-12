<!-- src/components/WeatherChart.vue -->
<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref, watch } from "vue";
import { Chart, registerables } from "chart.js";

Chart.register(...registerables);

const props = defineProps<{
  forecastData: any[]; // Отримує вже відфільтровані дані від батька
  mode: "day" | "week"; // Знаємо, який режим зараз активний
}>();

const canvasRef = ref<HTMLCanvasElement | null>(null);
let chartInstance: Chart | null = null;

const renderChart = () => {
  if (!canvasRef.value) return;

  if (chartInstance) {
    chartInstance.destroy();
  }

  // Форматуємо підписи для осі X залежно від режиму
  const labels = props.forecastData.map((item) => {
    const date = new Date(item.dt * 1000);
    if (props.mode === "day") {
      // Для дня показуємо тільки час: "15:00"
      return date.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });
    } else {
      // ДЛЯ 5 ДНІВ: Показуємо повний день тижня та дату, наприклад: "Понеділок, 15.06"
      const dayOfWeek = date.toLocaleDateString([], { weekday: "short" }); // "Пн", "Вв"
      const dayOfMonth = date.toLocaleDateString([], {
        day: "2-digit",
        month: "2-digit",
      }); // "15.06"
      return `${dayOfWeek}, ${dayOfMonth}`;
    }
  });

  const temperatures = props.forecastData.map((item) =>
    Math.round(item.main.temp),
  );

  chartInstance = new Chart(canvasRef.value, {
    type: "line",
    data: {
      labels: labels,
      datasets: [
        {
          label: "Температура (°C)",
          data: temperatures,
          borderColor: "#3b82f6",
          backgroundColor: "rgba(59, 130, 246, 0.1)",
          borderWidth: 2,
          fill: true,
          tension: 0.3,
          pointRadius: props.mode === "day" ? 4 : 2, // Трішки зменшуємо точки для тижня, бо їх буде більше
          pointBackgroundColor: "#3b82f6",
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
      },
      scales: {
        y: {
          grid: { color: "rgba(0, 0, 0, 0.05)" },
          ticks: { color: "#888" },
        },
        x: {
          grid: { display: false },
          ticks: {
            color: "#888",
            maxRotation: 45, // Нахиляємо підписи на мобілках, щоб не налізали один на одного
            minRotation: 0,
          },
        },
      },
    },
  });
};

// Перемальовуємо при зміні даних або режиму (день/тиждень)
watch(
  [() => props.forecastData, () => props.mode],
  () => {
    renderChart();
  },
  { deep: true },
);

onMounted(() => {
  renderChart();
});

onBeforeUnmount(() => {
  if (chartInstance) {
    chartInstance.destroy();
  }
});
</script>

<template>
  <div class="chart-container">
    <canvas ref="canvasRef"></canvas>
  </div>
</template>

<style scoped>
.chart-container {
  position: relative;
  width: 100%;
  height: 220px;
  margin-top: 16px;
}
</style>
