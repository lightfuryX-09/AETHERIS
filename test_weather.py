
from weather import (
    fetch_forecast_weather,
    fetch_air_quality
)

city = input("Enter city name: ").strip()

try:
    # Test forecast API
    print("\nFetching weather forecast...")

    forecast = fetch_forecast_weather(city)

    print("\n--- CURRENT WEATHER ---")
    print(forecast["current"])

    print("\n--- 7-DAY FORECAST ---")
    print(forecast["daily"].to_string(index=False))

    # Test air quality API
    print("\nFetching air quality...")

    air = fetch_air_quality(city)

    print("\n--- CURRENT AIR QUALITY ---")
    print(air["current"])

    print("\n--- HOURLY AIR QUALITY ---")
    print(air["hourly"].head(10).to_string(index=False))

    print("\nAll tests completed!")

except Exception as e:
    print("\nSomething went wrong:")
    print(e)
