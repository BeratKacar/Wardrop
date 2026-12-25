// Free weather via Open-Meteo (no API key needed).
const CODES = {
  0: 'clear sky', 1: 'mostly clear', 2: 'partly cloudy', 3: 'overcast',
  45: 'fog', 48: 'freezing fog',
  51: 'light drizzle', 53: 'drizzle', 55: 'heavy drizzle',
  56: 'freezing drizzle', 57: 'heavy freezing drizzle',
  61: 'light rain', 63: 'rain', 65: 'heavy rain',
  66: 'freezing rain', 67: 'heavy freezing rain',
  71: 'light snow', 73: 'snow', 75: 'heavy snow', 77: 'snow grains',
  80: 'light showers', 81: 'showers', 82: 'violent showers',
  85: 'snow showers', 86: 'heavy snow showers',
  95: 'thunderstorm', 96: 'thunderstorm with hail', 99: 'severe thunderstorm with hail',
};

export async function getWeather(city) {
  if (!city) return null;
  try {
    const geoRes = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1`,
      { cache: 'no-store' }
    );
    const geo = await geoRes.json();
    const place = geo.results?.[0];
    if (!place) return null;

    const url =
      'https://api.open-meteo.com/v1/forecast' +
      `?latitude=${place.latitude}&longitude=${place.longitude}` +
      '&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m' +
      '&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code' +
      '&timezone=auto&forecast_days=1';
    const res = await fetch(url, { next: { revalidate: 900 } });
    const w = await res.json();

    return {
      place: [place.name, place.country].filter(Boolean).join(', '),
      now: Math.round(w.current.temperature_2m),
      feelsLike: Math.round(w.current.apparent_temperature),
      wind: Math.round(w.current.wind_speed_10m),
      condition: CODES[w.current.weather_code] || 'unknown',
      high: Math.round(w.daily.temperature_2m_max[0]),
      low: Math.round(w.daily.temperature_2m_min[0]),
      rainChance: w.daily.precipitation_probability_max[0] ?? 0,
      dayCondition: CODES[w.daily.weather_code[0]] || 'unknown',
    };
  } catch {
    return null;
  }
}

export function describeWeather(w) {
  if (!w) return 'Weather unavailable (no city set or lookup failed).';
  return (
    `${w.place}: now ${w.now}°C (feels like ${w.feelsLike}°C), ${w.condition}, wind ${w.wind} km/h. ` +
    `Today: high ${w.high}°C, low ${w.low}°C, ${w.dayCondition}, ${w.rainChance}% chance of precipitation.`
  );
}
