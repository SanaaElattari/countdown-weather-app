import { useState } from "react";
import "./App.css";

const TOMORROW_API_KEY = import.meta.env.VITE_TOMORROW_API_KEY;
const OPENWEATHER_API_KEY = import.meta.env.VITE_OPENWEATHER_API_KEY;
const NYT_API_KEY = import.meta.env.VITE_NYT_API_KEY;

function App() {
  const [locationInput, setLocationInput] = useState("");
  const [location, setLocation] = useState(null);
  const [weather, setWeather] = useState(null);
  const [news, setNews] = useState([]);
  const [visibleStories, setVisibleStories] = useState(5);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  console.log("Tomorrow key loaded?", TOMORROW_API_KEY ? "YES" : "NO");
  console.log("OpenWeather key loaded?", OPENWEATHER_API_KEY ? "YES" : "NO");
  console.log("NYT key loaded?", NYT_API_KEY ? "YES" : "NO");

  function getWeatherDescription(code) {
    const weatherCodes = {
      0: "Unknown",
      1000: "Clear",
      1100: "Mostly Clear",
      1101: "Partly Cloudy",
      1102: "Mostly Cloudy",
      1001: "Cloudy",
      2000: "Fog",
      2100: "Light Fog",
      4000: "Drizzle",
      4001: "Rain",
      4200: "Light Rain",
      4201: "Heavy Rain",
      5000: "Snow",
      5001: "Flurries",
      5100: "Light Snow",
      5101: "Heavy Snow",
      6000: "Freezing Drizzle",
      6001: "Freezing Rain",
      6200: "Light Freezing Rain",
      6201: "Heavy Freezing Rain",
      7000: "Ice Pellets",
      7101: "Heavy Ice Pellets",
      7102: "Light Ice Pellets",
      8000: "Thunderstorm",
    };

    return weatherCodes[code] || "Weather";
  }

  function getWeatherIcon(code) {
    if (code === 1000) return "☀️";
    if (code === 1100 || code === 1101) return "🌤️";
    if (code === 1102 || code === 1001) return "☁️";
    if (code === 4000 || code === 4001 || code === 4200 || code === 4201)
      return "🌧️";
    if (code === 5000 || code === 5001 || code === 5100 || code === 5101)
      return "❄️";
    if (code === 8000) return "⛈️";
    if (code === 2000 || code === 2100) return "🌫️";

    return "🌡️";
  }

  function formatTime(timeString) {
    const date = new Date(timeString);

    return date.toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit",
    });
  }

  function formatDate(timeString) {
    const date = new Date(timeString);

    return date.toLocaleDateString([], {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
  }

  function inputIsCoordinates(input) {
    const parts = input.split(",");

    if (parts.length !== 2) {
      return false;
    }

    const lat = parseFloat(parts[0]);
    const lon = parseFloat(parts[1]);

    return !isNaN(lat) && !isNaN(lon);
  }

  async function getCoordinates(input) {
    if (inputIsCoordinates(input)) {
      const parts = input.split(",");
      const lat = parseFloat(parts[0]);
      const lon = parseFloat(parts[1]);

      return {
        name: "Custom Coordinates",
        lat,
        lon,
      };
    }

    if (!OPENWEATHER_API_KEY) {
      throw new Error(
        "OpenWeather API key is missing. Check that VITE_OPENWEATHER_API_KEY is inside your .env file."
      );
    }

    const geoUrl = `https://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(
      input
    )}&limit=1&appid=${OPENWEATHER_API_KEY}`;

    const response = await fetch(geoUrl);
    const data = await response.json();

    console.log("OpenWeather response status:", response.status);
    console.log("OpenWeather data:", data);

    if (!response.ok) {
      throw new Error(
        `OpenWeather location error ${response.status}: ${
          data.message || "Could not load location data."
        }`
      );
    }

    if (!Array.isArray(data) || data.length === 0) {
      throw new Error(
        "Location not found. Try a more specific search like 'Melbourne, FL, US' or coordinates like 28.0836,-80.6081."
      );
    }

    const place = data[0];

    return {
      name: place.name,
      state: place.state,
      country: place.country,
      lat: place.lat,
      lon: place.lon,
    };
  }

  async function getNews() {
    if (!NYT_API_KEY) {
      throw new Error(
        "NYT API key is missing. Check that VITE_NYT_API_KEY is inside your .env file."
      );
    }

    const newsUrl = `https://api.nytimes.com/svc/topstories/v2/home.json?api-key=${NYT_API_KEY}`;

    const response = await fetch(newsUrl);
    const data = await response.json();

    console.log("NYT response status:", response.status);
    console.log("NYT data:", data);

    if (!response.ok) {
      throw new Error(
        `NYT news error ${response.status}: ${
          data.fault?.faultstring ||
          data.message ||
          "Could not load news stories."
        }`
      );
    }

    if (!data.results) {
      throw new Error("Could not load news stories.");
    }

    setNews(data.results);
    setVisibleStories(5);
  }

  async function getWeather() {
    if (!locationInput.trim()) {
      setError("Please enter a city, zip code, or latitude/longitude.");
      return;
    }

    setLoading(true);
    setError("");
    setWeather(null);
    setLocation(null);
    setNews([]);

    try {
      const foundLocation = await getCoordinates(locationInput);
      setLocation(foundLocation);

      if (!TOMORROW_API_KEY) {
        throw new Error(
          "Tomorrow.io API key is missing. Check that VITE_TOMORROW_API_KEY is inside your .env file."
        );
      }

      const coordinateString = `${foundLocation.lat},${foundLocation.lon}`;

      const weatherUrl = `https://api.tomorrow.io/v4/weather/forecast?location=${encodeURIComponent(
        coordinateString
      )}&apikey=${TOMORROW_API_KEY}&units=imperial&timesteps=1h&timesteps=1d`;

      const response = await fetch(weatherUrl);
      const data = await response.json();

      console.log("Tomorrow.io response status:", response.status);
      console.log("Tomorrow.io data:", data);

      if (!response.ok) {
        throw new Error(
          `Tomorrow.io weather error ${response.status}: ${
            data.message || "Could not load weather data."
          }`
        );
      }

      setWeather(data);

      await getNews();
    } catch (err) {
      setError(err.message);
    }

    setLoading(false);
  }

  function getStoryImage(story) {
    if (!story.multimedia || story.multimedia.length === 0) {
      return null;
    }

    return story.multimedia[0].url;
  }

  const hourlyForecast = weather?.timelines?.hourly || [];
  const dailyForecast = weather?.timelines?.daily || [];
  const currentWeather = hourlyForecast[0];

  return (
    <div className="app">
      <h1>Weather + News App</h1>

      <p className="subtitle">
        Enter a city, zip code, or latitude/longitude to get the weather
        forecast and top news stories.
      </p>

      <div className="search-box">
        <input
          type="text"
          placeholder="Example: New York or 28.0836,-80.6081"
          value={locationInput}
          onChange={(e) => setLocationInput(e.target.value)}
        />

        <button onClick={getWeather}>Search</button>
      </div>

      {loading && <p className="loading">Loading weather and news...</p>}

      {error && <p className="error">{error}</p>}

      {location && (
        <div className="location-card">
          <h2>Location</h2>

          <p>
            <strong>Name:</strong> {location.name}
            {location.state ? `, ${location.state}` : ""}
            {location.country ? `, ${location.country}` : ""}
          </p>

          <p>
            <strong>Latitude:</strong> {location.lat}
          </p>

          <p>
            <strong>Longitude:</strong> {location.lon}
          </p>
        </div>
      )}

      {weather && currentWeather && (
        <>
          <div className="current-card">
            <h2>Current Weather</h2>

            <div className="current-main">
              <span className="weather-icon">
                {getWeatherIcon(currentWeather.values.weatherCode)}
              </span>

              <div>
                <h3>{Math.round(currentWeather.values.temperature)}°F</h3>

                <p>{getWeatherDescription(currentWeather.values.weatherCode)}</p>
              </div>
            </div>

            <div className="weather-details">
              <p>
                <strong>Feels Like:</strong>{" "}
                {Math.round(currentWeather.values.temperatureApparent)}°F
              </p>

              <p>
                <strong>Humidity:</strong>{" "}
                {Math.round(currentWeather.values.humidity)}%
              </p>

              <p>
                <strong>Wind Speed:</strong>{" "}
                {Math.round(currentWeather.values.windSpeed)} mph
              </p>

              <p>
                <strong>Precipitation Probability:</strong>{" "}
                {Math.round(currentWeather.values.precipitationProbability)}%
              </p>
            </div>
          </div>

          <section>
            <h2>Hourly Forecast: Next 24 Hours</h2>

            <div className="forecast-row">
              {hourlyForecast.slice(0, 24).map((hour) => (
                <div className="forecast-card" key={hour.time}>
                  <p className="forecast-time">{formatTime(hour.time)}</p>

                  <p className="small-icon">
                    {getWeatherIcon(hour.values.weatherCode)}
                  </p>

                  <p className="forecast-temp">
                    {Math.round(hour.values.temperature)}°F
                  </p>

                  <p className="forecast-desc">
                    {getWeatherDescription(hour.values.weatherCode)}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section>
            <h2>Daily Forecast: Next 7 Days</h2>

            <div className="forecast-row">
              {dailyForecast.slice(0, 7).map((day) => (
                <div className="forecast-card" key={day.time}>
                  <p className="forecast-time">{formatDate(day.time)}</p>

                  <p className="small-icon">
                    {getWeatherIcon(day.values.weatherCodeMax)}
                  </p>

                  <p className="forecast-temp">
                    {Math.round(day.values.temperatureMax)}° /{" "}
                    {Math.round(day.values.temperatureMin)}°F
                  </p>

                  <p className="forecast-desc">
                    {getWeatherDescription(day.values.weatherCodeMax)}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </>
      )}

      {news.length > 0 && (
        <section className="news-section">
          <h2>Top News Stories</h2>

          <div className="news-grid">
            {news.slice(0, visibleStories).map((story) => {
              const image = getStoryImage(story);

              return (
                <div className="news-card" key={story.url}>
                  {image && (
                    <img
                      src={image}
                      alt={story.title}
                      className="news-image"
                    />
                  )}

                  <div className="news-content">
                    <h3>{story.title}</h3>

                    <p className="news-author">
                      {story.byline || "New York Times"}
                    </p>

                    <p>{story.abstract}</p>

                    <a
                      href={story.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Read Full Story
                    </a>
                  </div>
                </div>
              );
            })}
          </div>

          {visibleStories < news.length && (
            <button
              className="load-more-button"
              onClick={() => setVisibleStories(visibleStories + 5)}
            >
              Load More Stories
            </button>
          )}
        </section>
      )}
    </div>
  );
}

export default App;