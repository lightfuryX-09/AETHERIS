export function createPredictionChart(
    canvas,
    labels,
    actualTemperatures,
    predictedTemperatures
) {
    return new Chart(canvas, {
        type: "line",
        data: {
            labels,
            datasets: [
                {
                    label: "Observed temperature",
                    data: actualTemperatures,
                    borderColor: "#35d9f2",
                    backgroundColor: "rgba(53, 217, 242, 0.08)",
                    tension: 0.3,
                    pointRadius: 2
                },
                {
                    label: "Predicted temperature",
                    data: predictedTemperatures,
                    borderColor: "#f0a64b",
                    backgroundColor: "rgba(240, 166, 75, 0.08)",
                    borderDash: [6, 5],
                    tension: 0.3,
                    pointRadius: 3
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    labels: { color: "#c5d5e5" }
                }
            },
            scales: {
                x: {
                    ticks: { color: "#91a4ba" },
                    grid: { color: "rgba(145,164,186,0.08)" }
                },
                y: {
                    ticks: { color: "#91a4ba" },
                    grid: { color: "rgba(145,164,186,0.08)" }
                }
            }
        }
    });
}