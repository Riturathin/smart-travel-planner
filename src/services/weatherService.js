import axios from 'axios';

const API_KEY = import.meta.env.VITE_OPENWEATHER_KEY;
const BASE_URL = 'https://api.openweathermap.org/data/2.5/weather';

export const getWeather = async (lat, lon) => {
    console.log(`Fetching weather for: ${lat}, ${lon}`);
    try {
        const response = await axios.get(BASE_URL, {
            params: {
                lat: lat,
                lon: lon,
                appid: API_KEY,
                units: 'imperial'
            }
        });
        console.log("Weather Data Received:", response.data);
        return response.data;
    } catch (error) {
        // This will catch if the key is not yet active
        console.error("Weather Error Status:", error.response?.status);
        console.error("Weather Error Message:", error.response?.data?.message);
        return null;
    }
};