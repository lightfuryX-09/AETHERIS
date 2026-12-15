// ==========================================
// AETHERIS — MAIN DASHBOARD CONTROLLER
// ==========================================

import { createTemperatureChart } from "./temperature.js";
import { createRainfallChart } from "./rainfall.js";
import { createHumidityChart } from "./humidity.js";
import { createPredictionChart } from "./predictions.js";

// ==========================================
// CONFIGURATION
// ==========================================

const API_BASE_URL = "https://aetheris-backend-gd2a.onrender.com";

let selectedCity = "Bengaluru";
let dashboardRequestId = 0;

let temperatureChart = null;
let rainfallChart = null;
let humidityChart = null;
let monthlyRainfallChart = null;
let climateTemperatureChart = null;
let predictionChart = null;

let map = null;
let mapMarker = null;
let temperatureHeatLayer = null; 
let temperatureLegend = null;


// ==========================================
// DOM HELPERS
// ==========================================

function getElement(id) {
    return document.getElementById(id);
}

function setText(id, value) {
    const element = getElement(id);
    if (element) element.textContent = value;
}

function numberOrDash(value, suffix = "") {
    const number = Number(value);
    return Number.isFinite(number) ? `${number}${suffix}` : `--${suffix}`;
}

function firstAvailable(object, keys) {
    if (!object) return undefined;

    for (const key of keys) {
        if (object[key] !== undefined && object[key] !== null) {
            return object[key];
        }
    }

    return undefined;
}

// ==========================================
// API HELPERS
// ==========================================

function buildApiUrl(endpoint, city) {
    return `${API_BASE_URL}${endpoint}?city=${encodeURIComponent(city)}`;
}

async function fetchAPI(endpoint, city) {
    const response = await fetch(buildApiUrl(endpoint, city));

    if (!response.ok) {
        throw new Error(`Server returned ${response.status} for ${endpoint}`);
    }

    return response.json();
}

async function fetchWeatherData(city) {
    return fetchAPI("/api/weather", city);
}

async function fetchClimateData(city) {
    return fetchAPI("/api/climate", city);
}

async function fetchPredictionData(city) {
    return fetchAPI("/api/predictions", city);
}

// ==========================================
// CITY SEARCH
// ==========================================

function setSelectedCity(city) {
    selectedCity = city.trim();
}

function validateCity(city) {
    return typeof city === "string" && city.trim().length > 0;
}

function getSelectedCity() {
    return selectedCity;
}

function updateDashboardStatus(message) {
    setText("dashboardStatus", message);
    console.log(`[Aetheris] ${message}`);
}

function handleDashboardError(error) {
    console.error("[Aetheris]", error);
    updateDashboardStatus(error.message || "Unable to load dashboard data.");
}

// ==========================================
// WEATHER CARDS
// ==========================================

function updateWeatherCards(data) {
    const current = data.current || {};
    const city = data.city || selectedCity;

    setText("weatherCity", String(city).toUpperCase());

    const temperature = firstAvailable(current, [
        "temperature_2m",
        "temperature",
        "temperature_2m_mean"
    ]);

    const humidity = firstAvailable(current, [
        "relative_humidity_2m",
        "humidity",
        "relative_humidity_2m_mean"
    ]);

    const wind = firstAvailable(current, [
        "wind_speed_10m",
        "windspeed",
        "wind_speed_10m_max"
    ]);

    const rain = firstAvailable(current, [
        "precipitation",
        "precipitation_sum"
    ]);

    setText("currentTemperature", numberOrDash(temperature, "°C"));
    setText("currentHumidity", numberOrDash(humidity, "%"));
    setText("currentWind", numberOrDash(wind, " km/h"));
    setText("currentRain", numberOrDash(rain, " mm"));

    setText(
        "weatherDescription",
        current.weather_description || current.description || "Current conditions"
    );

    updateAirQualityCards(data.air_quality || {});
}

// ==========================================
// AIR QUALITY
// ==========================================

function updateAirQualityCards(airQuality) {
    const current = airQuality.current || airQuality;

    const aqi = firstAvailable(current, [
        "european_aqi",
        "aqi"
    ]);

    const pm25 = firstAvailable(current, ["pm2_5", "pm25"]);
    const pm10 = firstAvailable(current, ["pm10"]);
    const no2 = firstAvailable(current, ["nitrogen_dioxide", "no2"]);

    setText("currentAQI", numberOrDash(aqi));
    setText("currentPM25", numberOrDash(pm25));
    setText("currentPM10", numberOrDash(pm10));
    setText("currentNO2", numberOrDash(no2));

    let description = "Air quality index";

    if (Number.isFinite(Number(aqi))) {
        const value = Number(aqi);

        if (value <= 20) description = "Good";
        else if (value <= 40) description = "Fair";
        else if (value <= 60) description = "Moderate";
        else if (value <= 80) description = "Poor";
        else description = "Very poor";
    }

    setText("aqiDescription", description);
}

// ==========================================
// CHART MANAGEMENT
// ==========================================

function destroyExistingChart(chart) {
    if (chart) chart.destroy();
}

function clearClimateCharts() {
    destroyExistingChart(temperatureChart);
    destroyExistingChart(rainfallChart);
    destroyExistingChart(humidityChart);

    temperatureChart = null;
    rainfallChart = null;
    humidityChart = null;
}

function clearPredictionChart() {
    destroyExistingChart(predictionChart);
    predictionChart = null;
}

// ==========================================
// CLIMATE CHARTS
// ==========================================

function updateClimateCharts(data) {
    clearClimateCharts();

    const monthly = data.monthly_climate || [];
    const climateAnalysis = data.climate_analysis || {};
   
    const annual = climateAnalysis.annual_rainfall?.length
    ? climateAnalysis.annual_rainfall
    : (data.annual_rainfall || []);
    const monthlyLabels = monthly.map(item =>
        `${item.month}/${item.year}`
    );

    const temperatures = monthly.map(item =>
        Number(item.temperature)
    );

    const humidity = monthly.map(item =>
        Number(item.humidity)
    );

    const rainfallLabels = annual.map(item =>
        String(item.year)
    );

    const rainfallValues = annual.map(item =>
    Number(item.annual_rainfall ?? item.precipitation)
);

    const temperatureCanvas = getElement("temperatureChart");
    const humidityCanvas = getElement("humidityChart");
    const rainfallCanvas = getElement("rainfallChart");

    if (temperatureCanvas && monthly.length) {
        temperatureChart = createTemperatureChart(
            temperatureCanvas,
            monthlyLabels,
            temperatures
        );
    }

    if (humidityCanvas && monthly.length) {
        humidityChart = createHumidityChart(
            humidityCanvas,
            monthlyLabels,
            humidity
        );
    }

    if (rainfallCanvas && annual.length) {
        rainfallChart = createRainfallChart(
            rainfallCanvas,
            rainfallLabels,
            rainfallValues
        );
    }
}

function updateClimateAnalysis(data) {
    const analysis = data.climate_analysis || {};

    // Long-term temperature trends
    const temperatureHistory = analysis.temperature_history || [];

    const temperatureCanvas = getElement("climateTemperatureChart");

    if (climateTemperatureChart) {
        climateTemperatureChart.destroy();
        climateTemperatureChart = null;
    }

    if (temperatureCanvas && temperatureHistory.length) {
        const labels = temperatureHistory.map(
            item => String(item.year)
        );

        const values = temperatureHistory.map(
            item => Number(item.average_temperature)
        );

        climateTemperatureChart = createTemperatureChart(
            temperatureCanvas,
            labels,
            values
        );
    }

    // Seasonal climate analysis
    const seasonalContainer = getElement("seasonalAnalysisContainer");
    const seasonalData = analysis.seasonal_analysis || [];

    if (seasonalContainer) {
        if (!seasonalData.length) {
            seasonalContainer.innerHTML = `
                <p class="empty-message">
                    Seasonal analysis is unavailable.
                </p>
            `;
        } else {
            // Group yearly records by season
            const seasonGroups = {};

            seasonalData.forEach(item => {
                const season = item.season || "Unknown";

                if (!seasonGroups[season]) {
                    seasonGroups[season] = {
                        temperature: [],
                        humidity: [],
                        rainfall: []
                    };
                }

                const temperature = Number(item.average_temperature);
                const humidity = Number(item.average_humidity);
                const rainfall = Number(item.total_rainfall);

                if (Number.isFinite(temperature)) {
                    seasonGroups[season].temperature.push(temperature);
                }

                if (Number.isFinite(humidity)) {
                    seasonGroups[season].humidity.push(humidity);
                }

                if (Number.isFinite(rainfall)) {
                    seasonGroups[season].rainfall.push(rainfall);
                }
            });

            // Calculate historical seasonal averages
            const average = values =>
                values.length
                    ? values.reduce((sum, value) => sum + value, 0) / values.length
                    : null;

            const format = (value, unit) =>
                value === null ? "--" : `${value.toFixed(1)} ${unit}`;

            seasonalContainer.innerHTML = Object.entries(seasonGroups)
                .map(([season, values]) => {
                    const temperature = average(values.temperature);
                    const humidity = average(values.humidity);
                    const rainfall = average(values.rainfall);

                    return `
                        <article class="weather-card">
                            <p class="card-label">
                                ${season.toUpperCase()}
                            </p>

                            <h3>${format(temperature, "°C")}</h3>
                            <p>Average temperature</p>

                            <h3>${format(humidity, "%")}</h3>
                            <p>Average humidity</p>

                            <h3>${format(rainfall, "mm")}</h3>
                            <p>Average seasonal rainfall</p>
                        </article>
                    `;
                })
                .join("");
        }
    }


    // Temperature trend metrics
    setText(
        "climateTemperatureChange",
        `${Number(analysis.temperature_change).toFixed(2)} °C`
    );

    setText(
        "climateDecadalTrend",
        `${Number(analysis.trend_per_decade).toFixed(2)} °C / decade`
    );


    // Climate summary
    setText("climateCity", analysis.city || data.city || selectedCity);
    setText("climateWettestMonth", analysis.wettest_month || "—");
    setText("climateDriestMonth", analysis.driest_month || "—");

    setText(
        "warmAnomalyDays",
        numberOrDash(analysis.warm_anomaly_days)
    );

    setText(
        "coolAnomalyDays",
        numberOrDash(analysis.cool_anomaly_days)
    );
    
    // Generate climate intelligence summary
    const summaryElement = getElement("climateSummaryText");

    if (summaryElement) {
        const city = analysis.city || data.city || selectedCity;
        const firstYear = analysis.first_complete_year;
        const lastYear = analysis.last_complete_year;

        const temperatureChange = Number(analysis.temperature_change);
        const decadalTrend = Number(analysis.trend_per_decade);

        const temperatureDescription =
            Number.isFinite(temperatureChange)
                ? temperatureChange > 0
                    ? `increased by ${temperatureChange.toFixed(2)}°C`
                    : temperatureChange < 0
                        ? `decreased by ${Math.abs(temperatureChange).toFixed(2)}°C`
                        : "remained relatively unchanged"
                : "has no available trend estimate";

        const trendDescription =
            Number.isFinite(decadalTrend)
                ? `${decadalTrend.toFixed(2)}°C per decade`
                : "unavailable";

        summaryElement.textContent =
            `${city}'s historical climate records from ${firstYear || "—"} to ${lastYear || "—"} ` +
            `show that average temperature ${temperatureDescription}. ` +
            `The estimated long-term temperature trend is ${trendDescription}. ` +
            `${analysis.wettest_month || "—"} is the wettest month, while ` +
            `${analysis.driest_month || "—"} is the driest. ` +
            `The dataset records ${numberOrDash(analysis.warm_anomaly_days)} warm anomaly days ` +
            `and ${numberOrDash(analysis.cool_anomaly_days)} cool anomaly days.`;
    }

    // Monthly rainfall chart
    if (monthlyRainfallChart) {
        monthlyRainfallChart.destroy();
        monthlyRainfallChart = null;
    }

    const monthlyRainfall = analysis.monthly_rainfall || [];
    const canvas = getElement("climateMonthlyRainfallChart");

    if (canvas && monthlyRainfall.length) {
        const labels = monthlyRainfall.map(item => item.month_name);

        const values = monthlyRainfall.map(item =>
            Number(item.rainfall)
        );

        monthlyRainfallChart = createRainfallChart(
            canvas,
            labels,
            values
        );
    }
}

// ==========================================
// PREDICTION CHART
// ==========================================

function updatePredictionChart(data) {
    clearPredictionChart();

    const observed = data.observed || [];
    const predicted = data.predicted || [];

    const labels = [
        ...observed.map(item => item.date),
        ...predicted.map(item => item.date)
    ];

    const actualTemperatures = [
        ...observed.map(item => Number(item.temperature)),
        ...predicted.map(() => null)
    ];

    const predictedTemperatures = [
        ...observed.map(() => null),
        ...predicted.map(item =>
            Number(item["predicted temperature"])
        )
    ];

    const canvas = getElement("predictionChart");

    if (canvas && labels.length) {
        predictionChart = createPredictionChart(
            canvas,
            labels,
            actualTemperatures,
            predictedTemperatures
        );
    }
}

// ==========================================
// FORECAST
// ==========================================

function updateForecast(data) {
    const container = getElement("forecastContainer");
    if (!container) return;

    container.innerHTML = "";

    const forecast = data.forecast || {};
    const daily = forecast.daily || forecast;

    let dates = [];
    let temperatures = [];
    let rainValues = [];

    if (Array.isArray(daily)) {
        dates = daily.map(item => item.date || item.time);
        temperatures = daily.map(item =>
            firstAvailable(item, ["temperature_2m_max", "temperature", "temperature_2m_mean"])
        );
        rainValues = daily.map(item =>
            firstAvailable(item, ["precipitation_sum", "precipitation"])
        );
    } else {
        dates = daily.time || daily.date || [];
        temperatures = daily.temperature_2m_max || daily.temperature_2m_mean || [];
        rainValues = daily.precipitation_sum || [];
    }

    if (!dates.length) {
        container.innerHTML = '<p class="empty-message">Forecast data unavailable.</p>';
        return;
    }

    dates.forEach((date, index) => {
        const card = document.createElement("article");
        card.className = "forecast-card";

        const day = document.createElement("p");
        day.className = "forecast-date";
        day.textContent = date;

        const temperature = document.createElement("h3");
        temperature.textContent = numberOrDash(temperatures[index], "°C");

        const rain = document.createElement("p");
        rain.textContent = `Rain: ${numberOrDash(rainValues[index], " mm")}`;

        card.append(day, temperature, rain);
        container.appendChild(card);
    });
}

// ==========================================
// MAP
// ==========================================

function initialiseMap() {
    const mapElement = getElement("weatherMap");

    if (!mapElement || typeof L === "undefined") {
        console.warn("Map element or Leaflet library is unavailable.");
        return;
    }

   map = L.map("weatherMap").setView([12.9716, 77.5946], 5);

    L.tileLayer(
    "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    {
        attribution: "&copy; OpenStreetMap contributors",
        maxZoom: 19
    }
).addTo(map);

    mapMarker = L.marker([12.9716, 77.5946]).addTo(map);
    mapMarker.bindPopup("Bengaluru");
}

async function updateMap(city) {
    if (!map || !mapMarker) return;

    try {
        const url =
            `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`;

        const response = await fetch(url);

        if (!response.ok) {
            throw new Error("Map location lookup failed.");
        }

        const result = await response.json();
        const location = result.results && result.results[0];

        if (!location) {
            console.warn("No map coordinates found for", city);
            return;
        }

        const latitude = location.latitude;
        const longitude = location.longitude;

        map.setView([latitude, longitude], 7);
        mapMarker.setLatLng([latitude, longitude]);
        mapMarker.setPopupContent(location.name).openPopup();

    } catch (error) {
        console.warn("Map update failed:", error);
    }
}


// ==========================================
// AETHERIS — GLOBAL TEMPERATURE GRID
// ==========================================

async function loadGlobalTemperatureHeatMap() {

    if (!map || typeof L.rectangle !== "function") {
        console.warn("Leaflet map is unavailable.");
        return;
    }

    try {
        console.log("[Aetheris] Collecting global temperatures...");

        const locations = [];

        // 5-degree global sampling grid.
        for (let latitude = -57.5; latitude <= 72.5; latitude += 5) {
            for (let longitude = -177.5; longitude <= 177.5; longitude += 5) {
                locations.push({ latitude, longitude });
            }
        }

        const batchSize = 80;
        const batches = [];

        for (let i = 0; i < locations.length; i += batchSize) {
            batches.push(locations.slice(i, i + batchSize));
        }

        const results = new Array(batches.length);
        let nextBatch = 0;

        // Limit simultaneous API requests.
        async function worker() {

            while (nextBatch < batches.length) {

                const batchIndex = nextBatch++;
                const batch = batches[batchIndex];

                const latitudes = batch.map(p => p.latitude).join(",");
                const longitudes = batch.map(p => p.longitude).join(",");

                const url =
                    `https://api.open-meteo.com/v1/forecast` +
                    `?latitude=${latitudes}` +
                    `&longitude=${longitudes}` +
                    `&current=temperature_2m`;

                const response = await fetch(url);

                if (!response.ok) {
                    throw new Error("Global temperature request failed.");
                }

                results[batchIndex] = await response.json();
            }
        }

        await Promise.all(
            Array.from(
                { length: 4 },
                () => worker()
            )
        );

        // Actual temperature → colour.
        function getTemperatureColor(temp) {

            if (temp <= -20) return "#263baf";
            if (temp <= -10) return "#2878d0";
            if (temp <= 0) return "#36b8cf";
            if (temp <= 10) return "#55c98a";
            if (temp <= 20) return "#e6d65a";
            if (temp <= 30) return "#f59a43";
            if (temp <= 40) return "#e64b3b";

            return "#a91f50";
        }

        // Remove previous grid and legend.
        if (temperatureHeatLayer) {
            map.removeLayer(temperatureHeatLayer);
        }

        if (temperatureLegend) {
            map.removeControl(temperatureLegend);
        }

        const temperatureGrid = L.layerGroup();
        let validLocations = 0;

        results.forEach((result, batchIndex) => {

            const readings = Array.isArray(result)
                ? result
                : [result];

            const batch = batches[batchIndex];

            readings.forEach((reading, index) => {

                const temperature = reading.current?.temperature_2m;

                if (!Number.isFinite(temperature)) return;

                const location = batch[index];

                const bounds = [
                    [location.latitude - 2.5, location.longitude - 2.5],
                    [location.latitude + 2.5, location.longitude + 2.5]
                ];

                L.rectangle(bounds, {
                    color: "transparent",
                    weight: 0,
                    fillColor: getTemperatureColor(temperature),
                    fillOpacity: 0.58,
                    interactive: false
                }).addTo(temperatureGrid);

                validLocations++;
            });
        });

        if (validLocations === 0) {
            throw new Error("No temperature readings received.");
        }

        temperatureHeatLayer = temperatureGrid.addTo(map);

        // ======================================
        // TEMPERATURE LEGEND
        // ======================================

        temperatureLegend = L.control({
            position: "bottomleft"
        });

        temperatureLegend.onAdd = function () {

            const div = L.DomUtil.create(
                "div",
                "aetheris-temperature-legend"
            );

            div.innerHTML = `
                <div style="
                    background: rgba(8, 17, 34, 0.94);
                    color: #eaf3ff;
                    padding: 13px 16px;
                    border-radius: 10px;
                    border: 1px solid rgba(90, 170, 255, 0.3);
                    box-shadow: 0 4px 18px rgba(0,0,0,0.35);
                    min-width: 210px;
                    font-family: Arial, sans-serif;
                ">
                    <div style="
                        font-size: 12px;
                        font-weight: bold;
                        letter-spacing: 1.2px;
                        margin-bottom: 10px;
                    ">
                        GLOBAL TEMPERATURE
                    </div>

                    <div style="
                        height: 10px;
                        border-radius: 6px;
                        background: linear-gradient(
                            to right,
                            #263baf,
                            #2878d0,
                            #36b8cf,
                            #55c98a,
                            #e6d65a,
                            #f59a43,
                            #e64b3b,
                            #a91f50
                        );
                    "></div>

                    <div style="
                        display: flex;
                        justify-content: space-between;
                        margin-top: 7px;
                        font-size: 10px;
                        color: #b9cce3;
                    ">
                        <span>-20°C</span>
                        <span>0°C</span>
                        <span>20°C</span>
                        <span>40°C+</span>
                    </div>

                    <div style="
                        margin-top: 9px;
                        font-size: 9px;
                        color: #8fa8c5;
                    ">
                        Modelled current temperatures · Open-Meteo
                    </div>
                </div>
            `;

            L.DomEvent.disableClickPropagation(div);

            return div;
        };

        temperatureLegend.addTo(map);

        console.log(
            `[Aetheris] Temperature grid loaded: ${validLocations} locations.`
        );

    } catch (error) {
        console.error(
            "[Aetheris] Temperature grid failed:",
            error
        );
    }
}

// ==========================================
// DASHBOARD REFRESH
// ==========================================

async function refreshDashboard(city = selectedCity) {
    if (!validateCity(city)) {
        updateDashboardStatus("Please enter a city name.");
        return;
    }

    setSelectedCity(city);
    const requestId = ++dashboardRequestId;

    updateDashboardStatus(`Loading data for ${selectedCity}...`);

    try {
        const [weatherData, climateData, predictionData] =
            await Promise.all([
                fetchWeatherData(selectedCity),
                fetchClimateData(selectedCity),
                fetchPredictionData(selectedCity)
            ]);

        // Ignore responses from an older search.
        if (requestId !== dashboardRequestId) return;

        updateWeatherCards(weatherData);
        updateForecast(weatherData);
        updateClimateCharts(climateData);
        updateClimateAnalysis(climateData);
        updatePredictionChart(predictionData);

        await updateMap(selectedCity);
        updateDashboardStatus(`Dashboard updated for ${selectedCity}.`);

    } catch (error) {
        if (requestId === dashboardRequestId) {
            handleDashboardError(error);
        }
    }
}

// ==========================================
// SEARCH EVENT
// ==========================================

function initialiseSearch() {
    const searchButton = getElement("searchButton");
    const cityInput = getElement("cityInput");

    if (!searchButton || !cityInput) return;

    searchButton.addEventListener("click", () => {
        refreshDashboard(cityInput.value);
    });

    cityInput.addEventListener("keydown", event => {
        if (event.key === "Enter") {
            refreshDashboard(cityInput.value);
        }
    });
}


// ==========================================
// AETHERIS — WINDOW NAVIGATION
// ==========================================

export function openClimateWindow() {
    const climateWindow = getElement("climateWindow");

    if (!climateWindow) return;

    climateWindow.classList.remove("hidden");

    // Resize historical charts after the window becomes visible.
    requestAnimationFrame(() => {
        [
            temperatureChart,
            rainfallChart,
            humidityChart
        ].forEach(chart => {
            if (chart) chart.resize();
        });
    });

    console.log("[Aetheris] Climate Analysis opened.");
}

export function closeClimateWindow() {
    const climateWindow = getElement("climateWindow");

    if (!climateWindow) return;

    climateWindow.classList.add("hidden");

    console.log("[Aetheris] Returned to main dashboard.");
}

function initialiseClimateNavigation() {
    const openButton = getElement("openClimateButton");
    const closeButton = getElement("closeClimateButton");

    if (openButton) {
        openButton.addEventListener("click", openClimateWindow);
    }

    if (closeButton) {
        closeButton.addEventListener("click", closeClimateWindow);
    }
}
// ==========================================
// AETHERIS — TWO-HAND MAP ZOOM
// ==========================================
export function handleCVZoom(direction) {

    if (!map) return;

    if (direction === "IN") {
        map.setZoom(map.getZoom() + 1, {
            animate: true,
            duration: 0.6
        });
    }

    if (direction === "OUT") {
        map.setZoom(map.getZoom() - 1, {
            animate: true,
            duration: 0.6
        });
    }

    console.log(`[Aetheris] CV ZOOM: ${direction}`);
}

// ==========================================
// AETHERIS — CV GESTURE CONTROLS
// ==========================================

export function handleCVGesture(direction) {

    switch (direction) {

        case "UP": {
            const climateWindow = document.getElementById("climateWindow");

            if (climateWindow && !climateWindow.classList.contains("hidden")) {
                climateWindow.scrollBy({
                    top: -350,
                    behavior: "smooth"
                });
            } else {
                window.scrollBy({
                    top: -350,
                    behavior: "smooth"
                });
            }
            break;
        }

        case "DOWN": {
            const climateWindow = document.getElementById("climateWindow");

            if (climateWindow && !climateWindow.classList.contains("hidden")) {
                climateWindow.scrollBy({
                    top: 350,
                    behavior: "smooth"
                });
            } else {
                window.scrollBy({
                    top: 350,
                    behavior: "smooth"
                });
            }
            break;
        }

        case "LEFT":
            if (map) {
                map.panBy([-180, 0], {
                    animate: true,
                    duration: 0.4
                });
            }
            break;

        case "RIGHT":
            if (map) {
                map.panBy([180, 0], {
                    animate: true,
                    duration: 0.4
                });
            }
            break;
    }

    console.log(`[Aetheris] CV command executed: ${direction}`);
}

// ==========================================
// AETHERIS — CONTINUOUS CV MAP PANNING
// ==========================================

export function handleCVPan(deltaX, deltaY) {

    if (!map) return;

    map.panBy(
        [deltaX, deltaY],
        { animate: false }
    );
}
// ==========================================
// INITIALISE DASHBOARD
// ==========================================

function initialiseDashboard() {
    console.log("Aetheris Dashboard Initialised");

    initialiseMap();
    initialiseSearch();
    initialiseClimateNavigation();
    refreshDashboard();

    console.log("Dashboard is ready.");
}

initialiseDashboard();
