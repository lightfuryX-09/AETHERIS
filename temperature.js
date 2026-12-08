export function createTemperatureChart(canvas, labels, temperatures) {
    return new Chart(canvas, {
        type: "line",
        data: {
            labels,
            datasets: [{
                label: "Temperature (°C)",
                data: temperatures,
                borderColor: "#35d9f2",
                backgroundColor: "rgba(53, 217, 242, 0.12)",
                fill: true,
                tension: 0.35,
                pointRadius: 2
            }]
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