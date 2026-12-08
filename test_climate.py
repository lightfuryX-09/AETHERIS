
from weather import load_city_csv
from climate import (
    prepare_climate_data,
    analyse_temperature_trends,
    analyse_rainfall,
    analyse_seasonal_patterns,
    detect_heat_anomalies,
    generate_climate_summary
)

cities = ["Bengaluru", "Mumbai"]

for city in cities:

    print("\n================================")
    print("CLIMATE ANALYSIS:", city)
    print("================================")

    df = load_city_csv(city)

    temperature = analyse_temperature_trends(df=df)
    rainfall = analyse_rainfall(df=df)
    seasons = analyse_seasonal_patterns(df=df)
    anomalies = detect_heat_anomalies(df=df)
    summary = generate_climate_summary(city, df=df)

    print("\nTemperature trend:")
    print(temperature)

    print("\nRainfall:")
    print(rainfall)

    print("\nSeasonal analysis:")
    print(seasons)

    print("\nAnomaly sample:")
    print(anomalies.tail())

    print("\nClimate summary:")
    print(summary)