// import axios from 'axios';

const API_KEY = import.meta.env.VITE_ORS_API_KEY;
// Note the change to /geojson at the end
const BASE_URL = 'https://api.openrouteservice.org/v2/directions/driving-car/geojson';

export const getRoute = async (start, end) => {
  const API_KEY = import.meta.env.VITE_ORS_API_KEY;
  const url = `https://api.openrouteservice.org/v2/directions/driving-car?api_key=${API_KEY}&start=${start.lng},${start.lat}&end=${end.lng},${end.lat}`;

  const response = await fetch(url);
  const data = await response.json();

  return {
    distance: data.features[0].properties.summary.distance,
    duration: data.features[0].properties.summary.duration,
    // This is the array of [lng, lat] points for the actual road
    geometry: data.features[0].geometry.coordinates
  };
};