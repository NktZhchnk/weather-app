<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref, watch } from "vue";
import { Chart, registerables } from "chart.js";

Chart.register(...registerables);

const props = defineProps<{
  forecastData: any[];
  mode: "day" | "week";
}>();

const canvasRef = ref<HTMLCanvasElement | null>(null);
let chartInstance: Chart | null = null;

const renderChart = () => {
  if (!canvasRef.value) return;

  if (chartInstance) {
    chartInstance.destroy();
  }

  const labels = props.forecastData.map((item) => {
    const date = new Date(item.dt * 1000);
    if (props.mode === "day") {
      return date.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });
    } else {
      const dayOfWeek = date.toLocaleDateString([], { weekday: "short" });
      const dayOfMonth = date.toLocaleDateString([], {
        day: "2-digit",
        month: "2-digit",
      });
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
          pointRadius: props.mode === "day" ? 4 : 2,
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
            maxRotation: 45,
            minRotation: 0,
          },
        },
      },
    },
  });
};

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
