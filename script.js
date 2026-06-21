// Weather Dashboard using Open-Meteo (free, no API key required)
// Geocoding API: https://open-meteo.com/en/docs/geocoding-api
// Forecast API:  https://open-meteo.com/en/docs

const GEOCODE_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';

const form = document.getElementById('search-form');
const cityInput = document.getElementById('city-input');
const submitButton = form.querySelector('button[type="submit"]');
const statusEl = document.getElementById('status');
const card = document.getElementById('weather-card');

const cityNameEl = document.getElementById('city-name');
const dateTimeEl = document.getElementById('date-time');
const iconEl = document.getElementById('weather-icon');
const tempEl = document.getElementById('temperature');
const conditionEl = document.getElementById('condition');
const humidityEl = document.getElementById('humidity');
const windEl = document.getElementById('wind-speed');
const feelsLikeEl = document.getElementById('feels-like');

// WMO weather code -> { description, icon emoji }
// Reference: https://open-meteo.com/en/docs#weathervariables
const WEATHER_CODES = {
  0: ['Clear sky', '☀️'],
  1: ['Mainly clear', '🌤️'],
  2: ['Partly cloudy', '⛅'],
  3: ['Overcast', '☁️'],
  45: ['Fog', '🌫️'],
  48: ['Freezing fog', '🌫️'],
  51: ['Light drizzle', '🌦️'],
  53: ['Moderate drizzle', '🌦️'],
  55: ['Dense drizzle', '🌧️'],
  56: ['Light freezing drizzle', '🌧️'],
  57: ['Dense freezing drizzle', '🌧️'],
  61: ['Slight rain', '🌧️'],
  63: ['Moderate rain', '🌧️'],
  65: ['Heavy rain', '🌧️'],
  66: ['Light freezing rain', '🌧️'],
  67: ['Heavy freezing rain', '🌧️'],
  71: ['Slight snow fall', '🌨️'],
  73: ['Moderate snow fall', '🌨️'],
  75: ['Heavy snow fall', '❄️'],
  77: ['Snow grains', '❄️'],
  80: ['Slight rain showers', '🌦️'],
  81: ['Moderate rain showers', '🌧️'],
  82: ['Violent rain showers', '⛈️'],
  85: ['Slight snow showers', '🌨️'],
  86: ['Heavy snow showers', '❄️'],
  95: ['Thunderstorm', '⛈️'],
  96: ['Thunderstorm with slight hail', '⛈️'],
  99: ['Thunderstorm with heavy hail', '⛈️'],
};

function getWeatherInfo(code) {
  return WEATHER_CODES[code] || ['Unknown', '🌡️'];
}

function setStatus(message, isError = false) {
  statusEl.textContent = message;
  statusEl.classList.toggle('error', isError);
}

async function geocodeCity(city) {
  const url = `${GEOCODE_URL}?name=${encodeURIComponent(city)}&count=1&language=en&format=json`;
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error('Failed to reach geocoding service.');
  }

  const data = await response.json();

  if (!data.results || data.results.length === 0) {
    throw new Error(`City "${city}" not found. Check the spelling and try again.`);
  }

  const place = data.results[0];
  return {
    name: place.name,
    country: place.country || place.admin1 || '',
    latitude: place.latitude,
    longitude: place.longitude,
  };
}

async function fetchWeather(latitude, longitude) {
  const params = new URLSearchParams({
    latitude,
    longitude,
    current: 'temperature_2m,relative_humidity_2m,apparent_temperature,wind_speed_10m,weather_code',
    timezone: 'auto',
  });

  const url = `${FORECAST_URL}?${params.toString()}`;
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error('Failed to reach weather service.');
  }

  const data = await response.json();

  if (!data.current) {
    throw new Error('Weather data unavailable for this location.');
  }

  return data.current;
}

function renderWeather(location, current) {
  const [description, emoji] = getWeatherInfo(current.weather_code);

  cityNameEl.textContent = location.country
    ? `${location.name}, ${location.country}`
    : location.name;
  dateTimeEl.textContent = new Date().toLocaleString(undefined, {
    weekday: 'long',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  iconEl.textContent = emoji;
  iconEl.setAttribute('aria-label', description);

  tempEl.textContent = `${Math.round(current.temperature_2m)}°C`;
  conditionEl.textContent = description;

  humidityEl.textContent = `${current.relative_humidity_2m}%`;
  windEl.textContent = `${current.wind_speed_10m} km/h`;
  feelsLikeEl.textContent = `${Math.round(current.apparent_temperature)}°C`;

  card.classList.remove('hidden');
}

let currentRequestId = 0;

async function handleSearch(city) {
  const requestId = ++currentRequestId;

  card.classList.add('hidden');
  setStatus('Loading weather data...');
  submitButton.disabled = true;

  try {
    const location = await geocodeCity(city);
    const current = await fetchWeather(location.latitude, location.longitude);

    // If a newer search has started since this one began, discard this result.
    if (requestId !== currentRequestId) {
      return;
    }

    renderWeather(location, current);
    setStatus('');
  } catch (error) {
    if (requestId !== currentRequestId) {
      return;
    }

    const message =
      error instanceof TypeError
        ? 'Network error: please check your internet connection and try again.'
        : error.message || 'Something went wrong. Please try again.';

    setStatus(message, true);
  } finally {
    if (requestId === currentRequestId) {
      submitButton.disabled = false;
    }
  }
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const city = cityInput.value.trim();

  if (!city) {
    setStatus('Please enter a city name.', true);
    return;
  }

  handleSearch(city);
});

// Load a default city on first visit
window.addEventListener('DOMContentLoaded', () => {
  cityInput.value = 'Madurai';
  handleSearch('Madurai');
});
