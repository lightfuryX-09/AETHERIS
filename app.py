
from flask import Flask, jsonify, request, send_from_directory
import pandas as pd
import os
from climate import generate_climate_summary
from weather import (
    fetch_forecast_weather,
    fetch_air_quality,
    load_city_csv,
    predict_city_next_week
)

# ==========================================
# AETHERIS — FLASK APPLICATION
# ==========================================

app = Flask(__name__, static_folder=None)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))


# ==========================================
# HELPER FUNCTIONS
# ==========================================

def clean_value(value):
    """Convert pandas and NumPy values into JSON-safe values."""

    if value is None:
        return None

    if isinstance(value, dict):
        return {key: clean_value(val) for key, val in value.items()}

    if isinstance(value, (list, tuple)):
        return [clean_value(item) for item in value]

    if isinstance(value, pd.Timestamp):
        return value.isoformat()

    try:
        if pd.isna(value):
            return None
    except (TypeError, ValueError):
        pass

    if hasattr(value, "item"):
        try:
            return value.item()
        except (ValueError, TypeError):
            pass

    return value


def dataframe_to_records(dataframe):
    """Convert a DataFrame into JSON-safe records."""

    if dataframe is None or dataframe.empty:
        return []

    records = dataframe.to_dict(orient="records")
    return [clean_value(record) for record in records]


def get_city():
    """Read and validate the city query parameter."""

    city = request.args.get("city", "").strip()

    if not city:
        raise ValueError("Please provide a city name.")

    return city


# ==========================================
# HOME PAGE
# ==========================================

@app.route("/")
def home():
    return send_from_directory(BASE_DIR, "index.html")


# ==========================================
# FRONTEND FILES
# ==========================================

@app.route("/<path:filename>")
def frontend_files(filename):

    allowed_files = {
    "style.css",
    "main.js",
    "temperature.js",
    "rainfall.js",
    "humidity.js",
    "predictions.js",
    "cv.js",
    "hand_landmarker.task"
}

    if filename not in allowed_files:
        return jsonify({"error": "File not found"}), 404

    return send_from_directory(BASE_DIR, filename)


# ==========================================
# API 1 — WEATHER + FORECAST + AIR QUALITY
# ==========================================

@app.route("/api/weather", methods=["GET"])
def weather_api():

    try:
        city = get_city()

        weather_data = fetch_forecast_weather(city)
        air_data = fetch_air_quality(city)

        current = clean_value(weather_data.get("current", {}))

        daily = dataframe_to_records(
            weather_data.get("daily")
        )

        hourly = dataframe_to_records(
            weather_data.get("hourly")
        )

        air_current = clean_value(
            air_data.get("current", {})
        )

        return jsonify({
            "city": weather_data.get("city", city),

            "coordinates": clean_value(
                weather_data.get("coordinates")
            ),

            "timezone": weather_data.get("timezone"),

            "current": current,

            "forecast": {
                "daily": daily,
                "hourly": hourly
            },

            "air_quality": {
                "current": air_current
            }
        })

    except Exception as error:
        return jsonify({
            "error": str(error)
        }), 500

# ==========================================
# API 2 — HISTORICAL CLIMATE ANALYSIS
# ==========================================

@app.route("/api/climate", methods=["GET"])
def climate_api():

    try:
        city = get_city()

        df = load_city_csv(city)

        if df is None or df.empty:
            raise ValueError(
                f"No historical climate data found for {city}."
            )

        df = df.copy()

        df["date"] = pd.to_datetime(df["date"])

        df["year"] = df["date"].dt.year
        df["month"] = df["date"].dt.month

        # ----------------------------------
        # EXISTING MONTHLY CLIMATE DATA
        # ----------------------------------

        monthly_climate = (
            df.groupby(["year", "month"])
            .agg({
                "temperature": "mean",
                "humidity": "mean"
            })
            .reset_index()
        )

        monthly_climate = dataframe_to_records(
            monthly_climate
        )

        # ----------------------------------
        # EXISTING ANNUAL RAINFALL DATA
        # ----------------------------------

        annual_rainfall = (
            df.groupby("year")["precipitation"]
            .sum()
            .reset_index()
        )

        annual_rainfall = dataframe_to_records(
            annual_rainfall
        )

        # ----------------------------------
        # NEW CLIMATE ANALYSIS ENGINE
        # ----------------------------------

        climate_analysis = generate_climate_summary(
            city=city,
            df=df
        )

        climate_analysis = clean_value(
            climate_analysis
        )

        # ----------------------------------
        # API RESPONSE
        # ----------------------------------

        return jsonify({

            "city": city,

            # Existing frontend data
            "monthly_climate": monthly_climate,
            "annual_rainfall": annual_rainfall,

            # New climate analysis data
            "climate_analysis": climate_analysis

        })

    except Exception as error:

        return jsonify({
            "error": str(error)
        }), 500

# ==========================================
# API 3 — AI TEMPERATURE PREDICTIONS
# ==========================================

@app.route("/api/predictions", methods=["GET"])
def predictions_api():

    try:
        city = get_city()

        # ----------------------------------
        # OBSERVED HISTORICAL TEMPERATURE
        # ----------------------------------

        historical_df = load_city_csv(city)

        if historical_df is None or historical_df.empty:
            raise ValueError(
                f"No historical data found for {city}."
            )

        historical_df = historical_df.copy()

        historical_df["date"] = pd.to_datetime(
            historical_df["date"]
        )

        historical_df = historical_df.sort_values("date")

        observed_df = historical_df.tail(30)[
            ["date", "temperature"]
        ]

        observed = dataframe_to_records(observed_df)

        # ----------------------------------
        # PREDICTED TEMPERATURE
        # ----------------------------------

        prediction_df = predict_city_next_week(
            city,
            folder=BASE_DIR
        )

        predicted = dataframe_to_records(
            prediction_df
        )

        return jsonify({
            "city": city,
            "observed": observed,
            "predicted": predicted
        })

    except Exception as error:
        return jsonify({
            "error": str(error)
        }), 500


# ==========================================
# RUN APPLICATION
# ==========================================

if __name__ == "__main__":
    app.run(
        host="127.0.0.1",
        port=5000,
        debug=True
    )
