# ==========================================
# AETHERIS — CLIMATE ANALYSIS ENGINE
# Multi-city historical climate analysis
# ==========================================

import pandas as pd
import numpy as np

from weather import load_city_csv
from weather import get_city_coordinates

# ==========================================
# CONFIGURATION
# ==========================================

# Conventional meteorological seasons.
# These are defaults, not fixed rules for every region.

NORTHERN_SEASONS = {
    "Winter": [12, 1, 2],
    "Spring": [3, 4, 5],
    "Summer": [6, 7, 8],
    "Autumn": [9, 10, 11]
}

SOUTHERN_SEASONS = {
    "Summer": [12, 1, 2],
    "Autumn": [3, 4, 5],
    "Winter": [6, 7, 8],
    "Spring": [9, 10, 11]
}

WARM_ANOMALY_THRESHOLD = 2.0
COOL_ANOMALY_THRESHOLD = -2.0

INDIAN_SEASONS = {
    "Winter": [12, 1, 2],
    "Summer / Pre-monsoon": [3, 4, 5],
    "Southwest Monsoon": [6, 7, 8, 9],
    "Post-monsoon": [10, 11]
}

# ==========================================
# AUTOMATIC SEASON SELECTION
# ==========================================

INDIAN_CITIES = {
    "bengaluru", "bangalore", "mumbai", "delhi",
    "chennai", "kolkata", "hyderabad", "pune",
    "ahmedabad", "jaipur", "lucknow", "kochi",
    "thiruvananthapuram", "bhubaneswar", "guwahati"
}


def get_city_season_definitions(city):
    city_name = city.strip().lower()

    # Use custom Indian seasonal patterns
    if city_name in INDIAN_CITIES:
        return INDIAN_SEASONS

    # Determine hemisphere using latitude
    latitude, longitude = get_city_coordinates(city)

    if latitude > 0:
        return NORTHERN_SEASONS

    elif latitude < 0:
        return SOUTHERN_SEASONS

    # Equatorial locations need a regional configuration
    return NORTHERN_SEASONS

# ==========================================
# DATA PREPARATION
# ==========================================

def prepare_climate_data(city=None, df=None):

    """
    Load and prepare historical climate data.

    Pass either:
        city="Bengaluru"
    or:
        df=existing_dataframe
    """

    if df is None:

        if city is None:
            raise ValueError("Provide a city or a DataFrame.")

        df = load_city_csv(city)

    else:
        df = df.copy()

    required_columns = [
        "date",
        "temperature",
        "precipitation"
    ]

    missing = [
        column for column in required_columns
        if column not in df.columns
    ]

    if missing:
        raise ValueError(
            f"Missing required columns: {missing}"
        )

    df["date"] = pd.to_datetime(
        df["date"],
        errors="coerce"
    )

    numeric_columns = [
        "temperature",
        "humidity",
        "precipitation",
        "windspeed"
    ]

    for column in numeric_columns:

        if column in df.columns:

            df[column] = pd.to_numeric(
                df[column],
                errors="coerce"
            )

    df = df.dropna(
        subset=["date", "temperature", "precipitation"]
    )

    # Ensure one record per calendar date.
    df = (
        df.sort_values("date")
        .drop_duplicates(subset=["date"], keep="last")
        .reset_index(drop=True)
    )

    df["year"] = df["date"].dt.year
    df["month"] = df["date"].dt.month

    return df


# ==========================================
# COMPLETENESS CHECKS
# ==========================================

def get_complete_years(df):

    """
    Return only years containing every calendar day.
    Leap years are handled automatically.
    """

    complete_years = []

    for year, group in df.groupby("year"):

        expected_days = (
            pd.Timestamp(year=int(year), month=12, day=31)
            .dayofyear
        )

        actual_days = group["date"].nunique()

        if actual_days == expected_days:
            complete_years.append(int(year))

    return complete_years


def get_complete_months(df):

    """
    Return only months containing every calendar day.
    """

    complete_months = []

    for (year, month), group in df.groupby(
        ["year", "month"]
    ):

        expected_days = pd.Period(
            f"{int(year)}-{int(month):02d}"
        ).days_in_month

        actual_days = group["date"].nunique()

        if actual_days == expected_days:

            complete_months.append(
                (int(year), int(month))
            )

    return complete_months


# ==========================================
# 1. TEMPERATURE TREND ANALYSIS
# ==========================================

def analyse_temperature_trends(city=None, df=None):

    df = prepare_climate_data(city, df)

    complete_years = get_complete_years(df)

    if len(complete_years) < 2:
        raise ValueError(
            "At least two complete years are required "
            "to calculate a temperature trend."
        )

    complete_data = df[
        df["year"].isin(complete_years)
    ]

    yearly_data = (
        complete_data
        .groupby("year")["temperature"]
        .mean()
        .reset_index()
        .rename(
            columns={"temperature": "average_temperature"}
        )
    )

    first_temperature = yearly_data.iloc[0][
        "average_temperature"
    ]

    last_temperature = yearly_data.iloc[-1][
        "average_temperature"
    ]

    temperature_change = (
        last_temperature - first_temperature
    )

    # Linear trend across complete annual averages.
    x = yearly_data["year"].to_numpy(dtype=float)
    y = yearly_data[
        "average_temperature"
    ].to_numpy(dtype=float)

    slope = np.polyfit(x, y, 1)[0]

    trend_per_decade = slope * 10

    return {
        "yearly_data": yearly_data,
        "temperature_change": float(temperature_change),
        "trend_per_decade": float(trend_per_decade),
        "first_complete_year": int(yearly_data.iloc[0]["year"]),
        "last_complete_year": int(yearly_data.iloc[-1]["year"])
    }


# ==========================================
# 2. RAINFALL ANALYSIS
# ==========================================

def analyse_rainfall(city=None, df=None):

    df = prepare_climate_data(city, df)

    # Annual rainfall: complete years only.
    complete_years = get_complete_years(df)

    annual_data = df[
        df["year"].isin(complete_years)
    ]

    yearly_data = (
        annual_data
        .groupby("year")["precipitation"]
        .sum()
        .reset_index()
        .rename(
            columns={"precipitation": "annual_rainfall"}
        )
    )

    # Monthly rainfall: complete calendar months only.
    complete_months = get_complete_months(df)

    monthly_rows = []

    for year, month in complete_months:

        month_data = df[
            (df["year"] == year) &
            (df["month"] == month)
        ]

        monthly_rows.append({
            "year": year,
            "month": month,
            "rainfall": float(
                month_data["precipitation"].sum()
            )
        })

    monthly_year_data = pd.DataFrame(monthly_rows)

    if monthly_year_data.empty:
        raise ValueError(
            "No complete calendar months are available."
        )

    monthly_data = (
        monthly_year_data
        .groupby("month")["rainfall"]
        .mean()
        .reindex(range(1, 13))
        .reset_index()
    )

    monthly_data["month_name"] = (
        pd.to_datetime(
            monthly_data["month"],
            format="%m",
            errors="coerce"
        ).dt.month_name()
    )

    available_months = monthly_data.dropna(
        subset=["rainfall"]
    )

    wettest_month = int(
        available_months.loc[
            available_months["rainfall"].idxmax(),
            "month"
        ]
    )

    driest_month = int(
        available_months.loc[
            available_months["rainfall"].idxmin(),
            "month"
        ]
    )

    return {
        "yearly_data": yearly_data,
        "monthly_data": monthly_data,
        "wettest_month": wettest_month,
        "driest_month": driest_month
    }


# ==========================================
# 3. SEASONAL ANALYSIS
# ==========================================

def analyse_seasonal_patterns(
    city=None,
    df=None,
    hemisphere="north",
    season_definitions=None
):

    """
    Analyse complete seasonal periods.

    hemisphere:
        "north" or "south"

    season_definitions:
        Optional custom dictionary.

    Example:
        {
            "Monsoon": [6, 7, 8, 9],
            "Post-monsoon": [10, 11],
            "Winter": [12, 1, 2],
            "Summer": [3, 4, 5]
        }
    """

    df = prepare_climate_data(city, df)

    if season_definitions is None:

        hemisphere = hemisphere.lower()

        if hemisphere == "north":
            season_definitions = NORTHERN_SEASONS

        elif hemisphere == "south":
            season_definitions = SOUTHERN_SEASONS

        else:
            raise ValueError(
                "Hemisphere must be 'north' or 'south'."
            )

    if "humidity" not in df.columns:
        humidity_available = False
    else:
        humidity_available = True

    seasonal_rows = []

    for season_name, months in season_definitions.items():

        if not months:
            continue

        if any(month < 1 or month > 12 for month in months):
            raise ValueError(
                f"Invalid month in season: {season_name}"
            )

        start_month = months[0]
        end_month = months[-1]

        wraps_year = start_month > end_month

        season_data = df[
            df["month"].isin(months)
        ].copy()

        # For a season crossing December/January,
        # December belongs to the following season-year.
        season_data["season_year"] = season_data["year"]

        if wraps_year:

            season_data.loc[
                season_data["month"] >= start_month,
                "season_year"
            ] += 1

        for season_year, group in season_data.groupby(
            "season_year"
        ):

            season_year = int(season_year)

            if wraps_year:

                start_date = pd.Timestamp(
                    year=season_year - 1,
                    month=start_month,
                    day=1
                )

                end_date = (
                    pd.Timestamp(
                        year=season_year,
                        month=end_month,
                        day=1
                    ) + pd.offsets.MonthEnd(0)
                )

            else:

                start_date = pd.Timestamp(
                    year=season_year,
                    month=start_month,
                    day=1
                )

                end_date = (
                    pd.Timestamp(
                        year=season_year,
                        month=end_month,
                        day=1
                    ) + pd.offsets.MonthEnd(0)
                )

            expected_dates = pd.date_range(
                start=start_date,
                end=end_date,
                freq="D"
            )

            actual_dates = pd.DatetimeIndex(
                group["date"].unique()
            )

            # Exclude incomplete seasons.
            if not expected_dates.isin(actual_dates).all():
                continue

            row = {
                "season": season_name,
                "year": season_year,
                "average_temperature": float(
                    group["temperature"].mean()
                ),
                "total_rainfall": float(
                    group["precipitation"].sum()
                )
            }

            if humidity_available:

                row["average_humidity"] = float(
                    group["humidity"].mean()
                )

            seasonal_rows.append(row)

    seasonal_data = pd.DataFrame(seasonal_rows)

    return seasonal_data


# ==========================================
# 4. HEAT ANOMALY INDICATORS
# ==========================================

def detect_heat_anomalies(city=None, df=None):

    """
    Compare each day's temperature against the
    historical average for that calendar month.

    This is a prototype indicator, not formal
    climate attribution.
    """

    df = prepare_climate_data(city, df)

    complete_years = get_complete_years(df)

    if complete_years:

        baseline_data = df[
            df["year"].isin(complete_years)
        ]

    else:

        baseline_data = df

    monthly_baseline = (
        baseline_data
        .groupby("month")["temperature"]
        .mean()
    )

    result = df[
        ["date", "temperature", "month"]
    ].copy()

    result["baseline_temperature"] = (
        result["month"].map(monthly_baseline)
    )

    result["temperature_anomaly"] = (
        result["temperature"] -
        result["baseline_temperature"]
    )

    result["anomaly_status"] = "Normal range"

    result.loc[
        result["temperature_anomaly"] >
        WARM_ANOMALY_THRESHOLD,
        "anomaly_status"
    ] = "Unusually warm"

    result.loc[
        result["temperature_anomaly"] <
        COOL_ANOMALY_THRESHOLD,
        "anomaly_status"
    ] = "Unusually cool"

    return result[
        [
            "date",
            "temperature",
            "baseline_temperature",
            "temperature_anomaly",
            "anomaly_status"
        ]
    ]


# ==========================================
# 5. COMPLETE CLIMATE SUMMARY
# ==========================================

def generate_climate_summary(
    city,
    df=None,
    hemisphere="north",
    season_definitions=None
):

    df = prepare_climate_data(city, df)
    if season_definitions is None:
            season_definitions = get_city_season_definitions(city)

    temperature_results = analyse_temperature_trends(
        df=df
    )

    rainfall_results = analyse_rainfall(
        df=df
    )

    seasonal_results = analyse_seasonal_patterns(
        df=df,
        hemisphere=hemisphere,
        season_definitions=season_definitions
    )

    anomaly_results = detect_heat_anomalies(
        df=df
    )

    temperature_change = (
        temperature_results["temperature_change"]
    )

    if temperature_change > 0.1:
        trend = "Increasing"

    elif temperature_change < -0.1:
        trend = "Decreasing"

    else:
        trend = "Relatively stable"

    warm_days = int(
        (
            anomaly_results["anomaly_status"] ==
            "Unusually warm"
        ).sum()
    )

    cool_days = int(
        (
            anomaly_results["anomaly_status"] ==
            "Unusually cool"
        ).sum()
    )

    month_names = {
        month: pd.Timestamp(
            year=2000,
            month=month,
            day=1
        ).month_name()
        for month in range(1, 13)
    }

    summary = {
        "city": city,

        "trend": trend,

        "temperature_change": temperature_change,

        "trend_per_decade": (
            temperature_results["trend_per_decade"]
        ),

        "first_complete_year": (
            temperature_results["first_complete_year"]
        ),

        "last_complete_year": (
            temperature_results["last_complete_year"]
        ),

        "wettest_month": month_names[
            rainfall_results["wettest_month"]
        ],

        "driest_month": month_names[
            rainfall_results["driest_month"]
        ],

        "warm_anomaly_days": warm_days,

        "cool_anomaly_days": cool_days,

        "seasonal_analysis": (
            seasonal_results.to_dict(orient="records")
        ),
        #GRAPH DATA
        "temperature_history": (
            temperature_results["yearly_data"].to_dict(orient="records")
        ),
         "annual_rainfall": (
            rainfall_results["yearly_data"].to_dict(orient="records")
        ),
        "monthly_rainfall": (
            rainfall_results["monthly_data"].to_dict(orient="records")
        )

        
    }

    

    return summary