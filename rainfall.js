export function createRainfallChart(canvas, labels, rainfall) {
    return new Chart(canvas, {
        type: "bar",
        data: {
            labels,
            datasets: [{
                label: "Precipitation (mm)",
                data: rainfall,
                backgroundColor: "rgba(54, 139, 255, 0.65)",
                borderColor: "#368bff",
                borderWidth: 1,
                borderRadius: 5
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
                    grid: { display: false }
                },
                y: {
                    ticks: { color: "#91a4ba" },
                    grid: { color: "rgba(145,164,186,0.08)" }
                }
            }
        }
    });
}