export function createHumidityChart(canvas, labels, humidity) {
    return new Chart(canvas, {
        type: "line",
        data: {
            labels,
            datasets: [{
                label: "Humidity (%)",
                data: humidity,
                borderColor: "#19c78b",
                backgroundColor: "rgba(25, 199, 139, 0.12)",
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
                    min: 0,
                    max: 100,
                    ticks: { color: "#91a4ba" },
                    grid: { color: "rgba(145,164,186,0.08)" }
                }
            }
        }
    });
}