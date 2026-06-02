import React from "react";
import { Bar, Line, Pie, Radar } from "react-chartjs-2";

export default function AutoChart({ metrics, history, proportions }) {
  // Decide chart type based on data shape
  if (history && history.length > 1) {
    // Line chart for trends
    const data = {
      labels: history.map((h, i) => `Scan ${i + 1}`),
      datasets: [
        {
          label: "Confidence (%)",
          data: history.map((h) => Math.round((h.confidence ?? 0) * 100)),
          borderColor: "rgba(54, 162, 235, 1)",
          backgroundColor: "rgba(54, 162, 235, 0.2)",
        },
      ],
    };
    return <Line data={data} options={{ responsive: true, plugins: { title: { display: true, text: "Confidence Trend" } } }} />;
  }
  if (proportions && proportions.length === 2) {
    // Pie chart for proportions
    const data = {
      labels: ["Fresh", "Spoiled"],
      datasets: [
        {
          data: proportions,
          backgroundColor: ["#36a2eb", "#ff6384"],
        },
      ],
    };
    return <Pie data={data} options={{ responsive: true, plugins: { title: { display: true, text: "Fresh vs Spoiled" } } }} />;
  }
  if (metrics && Object.keys(metrics).length > 2) {
    // Radar chart for multiple metrics
    const data = {
      labels: Object.keys(metrics),
      datasets: [
        {
          label: "Metrics (%)",
          data: Object.values(metrics).map((v) => Math.round((v ?? 0) * 100)),
          backgroundColor: "rgba(75,192,192,0.2)",
          borderColor: "rgba(75,192,192,1)",
        },
      ],
    };
    return <Radar data={data} options={{ responsive: true, plugins: { title: { display: true, text: "Prediction Metrics" } } }} />;
  }
  // Default: Bar chart for single scan metrics
  if (metrics) {
    const data = {
      labels: Object.keys(metrics),
      datasets: [
        {
          label: "Metrics (%)",
          data: Object.values(metrics).map((v) => Math.round((v ?? 0) * 100)),
          backgroundColor: "rgba(54, 162, 235, 0.7)",
        },
      ],
    };
    return <Bar data={data} options={{ responsive: true, plugins: { title: { display: true, text: "Prediction Metrics" } } }} />;
  }
  return <div>No data to visualize.</div>;
}
