import { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap, Polyline } from 'react-leaflet';
import { motion, AnimatePresence } from 'framer-motion';
import { MapPin, Navigation, Thermometer, Info, Search, Loader2, X } from 'lucide-react';
import { getRoute } from './services/routeService';
import { getWeather } from './services/weatherService';
import { getTravelAdvice, getHaltDetails } from './services/aiService';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

// Leaflet Icon Fix
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';
let DefaultIcon = L.icon({ iconUrl: markerIcon, shadowUrl: markerShadow, iconSize: [25, 41], iconAnchor: [12, 41] });
L.Marker.prototype.options.icon = DefaultIcon;

// Custom Icon for Halts
const haltIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-gold.png',
  shadowUrl: markerShadow,
  iconSize: [20, 32],
  iconAnchor: [10, 32],
  popupAnchor: [1, -34],
});

function MapController({ start, end }) {
  const map = useMap();
  useEffect(() => {
    if (start && end) {
      const bounds = L.latLngBounds([start.lat, start.lng], [end.lat, end.lng]);
      map.fitBounds(bounds, { padding: [50, 50] });
    }
  }, [start, end, map]);
  return null;
}

function App() {
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [routeData, setRouteData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [coords, setCoords] = useState({ start: null, end: null });
  const [halts, setHalts] = useState([]);
  const [selectedHalt, setSelectedHalt] = useState(null);

  const geocode = async (query) => {
    const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}`);
    const data = await res.json();
    if (data.length > 0) return { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon), name: data[0].display_name };
    throw new Error(`Location not found: ${query}`);
  };

  const calculateRoute = async (e) => {
    e.preventDefault();
    if (!origin || !destination) return;
    setLoading(true);
    setRouteData(null);
    setHalts([]);

    try {
      const startLoc = await geocode(origin);
      const endLoc = await geocode(destination);
      setCoords({ start: startLoc, end: endLoc });

      const route = await getRoute({ lng: startLoc.lng, lat: startLoc.lat }, { lng: endLoc.lng, lat: endLoc.lat });
      const weatherData = await getWeather(endLoc.lat, endLoc.lng);

      const distMiles = (route.distance * 0.000621).toFixed(2);
      const durMins = (route.duration / 60).toFixed(0);
      const advice = await getTravelAdvice(distMiles, durMins, { temp: weatherData.main.temp, description: weatherData.weather[0].description });

      setRouteData({ distance: distMiles, duration: durMins, temp: weatherData.main.temp, aiTips: advice });

      // HALT LOGIC - Inside the try block where 'route' exists
      const geom = route.geometry;
      const haltIndices = [Math.floor(geom.length * 0.25), Math.floor(geom.length * 0.5), Math.floor(geom.length * 0.75)];

      const haltData = await Promise.all(haltIndices.map(async (idx) => {
        const [lng, lat] = geom[idx];
        const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`);
        const cityInfo = await res.json();
        return {
          name: cityInfo.address.city || cityInfo.address.town || cityInfo.address.village || "Major Halt",
          lat, lng
        };
      }));
      setHalts(haltData);

    } catch (err) {
      alert(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleHaltClick = async (halt) => {
    setSelectedHalt({ ...halt, loading: true });
    try {
      const weather = await getWeather(halt.lat, halt.lng);
      const details = await getHaltDetails(halt.name, { temp: weather.main.temp });
      setSelectedHalt({ ...halt, details, temp: weather.main.temp, loading: false });
    } catch (err) {
      setSelectedHalt(null);
      alert("Error loading halt details");
    }
  };

  return (
    <div style={styles.container}>
      <header style={styles.header}>
        <h1 style={styles.title}>Smart Travel Planner</h1>
        <form onSubmit={calculateRoute} style={styles.searchBar}>
          <div style={styles.inputGroup}>
            <MapPin size={18} style={styles.inputIcon} />
            <input placeholder="Starting city..." value={origin} onChange={(e) => setOrigin(e.target.value)} style={styles.input} />
          </div>
          <div style={styles.inputGroup}>
            <Navigation size={18} style={styles.inputIcon} />
            <input placeholder="Destination..." value={destination} onChange={(e) => setDestination(e.target.value)} style={styles.input} />
          </div>
          <button type="submit" disabled={loading} style={styles.primaryButton}>
            {loading ? <Loader2 className="animate-spin" size={20} /> : "Calculate"}
          </button>
        </form>
      </header>

      <main style={styles.mainLayout}>
        <section style={styles.mapSection}>
          <MapContainer center={[20.5937, 78.9629]} zoom={5} style={styles.mapCanvas}>
            <TileLayer url="https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png" />
            {coords.start && <Marker position={[coords.start.lat, coords.start.lng]}><Popup>Start: {origin}</Popup></Marker>}
            {coords.end && <Marker position={[coords.end.lat, coords.end.lng]}><Popup>End: {destination}</Popup></Marker>}

            {/* HALT MARKERS - Must be inside MapContainer */}
            {halts.map((halt, i) => (
              <Marker key={i} position={[halt.lat, halt.lng]} icon={haltIcon} eventHandlers={{ click: () => handleHaltClick(halt) }}>
                <Popup>Explore {halt.name}</Popup>
              </Marker>
            ))}

            {coords.start && coords.end && (
              <>
                <Polyline positions={[[coords.start.lat, coords.start.lng], [coords.end.lat, coords.end.lng]]} color="#6366f1" weight={4} dashArray="10, 10" />
                <MapController start={coords.start} end={coords.end} />
              </>
            )}
          </MapContainer>
        </section>

        <section style={styles.detailsSection}>
          <AnimatePresence>
            {routeData && (
              <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} style={styles.card}>
                <div style={styles.statGrid}>
                  <div style={styles.statItem}><Navigation size={20} color="#6366f1" /><div><span style={styles.statLabel}>Distance</span><p style={styles.statValue}>{routeData.distance} mi</p></div></div>
                  <div style={styles.statItem}><Thermometer size={20} color="#f43f5e" /><div><span style={styles.statLabel}>Dest. Temp</span><p style={styles.statValue}>{routeData.temp}°F</p></div></div>
                </div>
                <div style={styles.aiSection}>
                  <h3 style={styles.aiTitle}><Info size={18} style={{ marginRight: 8 }} />AI Travel Advisory</h3>
                  <p style={styles.aiText}>{routeData.aiTips}</p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>
      </main>

      {/* SIDE PANEL */}
      <AnimatePresence>
        {selectedHalt && (
          <motion.div initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'spring', damping: 25, stiffness: 200 }} style={styles.sidePanel}>
            <div style={styles.panelHeader}>
              <h2 style={styles.haltTitle}>{selectedHalt.name}</h2>
              <X size={24} onClick={() => setSelectedHalt(null)} style={{ cursor: 'pointer' }} />
            </div>
            {selectedHalt.loading ? (
              <div style={styles.loaderContainer}><Loader2 className="animate-spin" size={40} color="#6366f1" /><p>Curating local guide...</p></div>
            ) : (
              <div style={styles.haltContent}>
                <div style={styles.haltBadge}>🌡️ Current: {selectedHalt.temp}°F</div>
                <div style={styles.detailsBody}>
                  {selectedHalt.details.split('\n').map((line, i) => {
                    // Basic regex to turn **text** into <strong>text</strong>
                    const formattedLine = line.split(/(\*\*.*?\*\*)/g).map((part, index) => {
                      if (part.startsWith('**') && part.endsWith('**')) {
                        return <strong key={index} style={{ fontWeight: '800' }}>{part.slice(2, -2)}</strong>;
                      }
                      return part;
                    });

                    return (
                      <p key={i} style={{ marginBottom: '12px', textAlign: 'left' }}>
                        {formattedLine}
                      </p>
                    );
                  })}
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

const styles = {
  container: { backgroundColor: '#f8fafc', minHeight: '100vh', fontFamily: '"Inter", sans-serif', overflowX: 'hidden' },
  header: { padding: '30px 20px', backgroundColor: '#fff', borderBottom: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', alignItems: 'center' },
  title: { fontSize: '1.8rem', fontWeight: '800', marginBottom: '20px', color: '#0f172a' },
  searchBar: { display: 'flex', gap: '12px', width: '100%', maxWidth: '800px' },
  inputGroup: { position: 'relative', flex: 1 },
  inputIcon: { position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' },
  input: { width: '100%', padding: '12px 12px 12px 40px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '1rem', outline: 'none' },
  primaryButton: { padding: '0 24px', backgroundColor: '#0f172a', color: '#fff', border: 'none', borderRadius: '8px', fontWeight: '600', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  mainLayout: { display: 'grid', gridTemplateColumns: '1.6fr 1fr', gap: '24px', padding: '24px', maxWidth: '1400px', margin: '0 auto' },
  mapSection: { height: '600px', borderRadius: '16px', overflow: 'hidden', boxShadow: '0 4px 20px rgba(0,0,0,0.08)' },
  mapCanvas: { height: '100%', width: '100%' },
  card: { backgroundColor: '#fff', padding: '24px', borderRadius: '16px', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)', border: '1px solid #e2e8f0' },
  statGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '20px' },
  statItem: { display: 'flex', alignItems: 'center', gap: '12px', padding: '15px', backgroundColor: '#f1f5f9', borderRadius: '10px' },
  statLabel: { fontSize: '0.75rem', color: '#64748b', fontWeight: '700', textTransform: 'uppercase' },
  statValue: { fontSize: '1.1rem', fontWeight: '700', margin: 0 },
  aiSection: { backgroundColor: '#eff6ff', padding: '15px', borderRadius: '10px', border: '1px solid #dbeafe' },
  aiTitle: { display: 'flex', alignItems: 'center', fontSize: '0.9rem', color: '#1e40af', marginBottom: '10px' },
  // SIDE PANEL STYLES
  sidePanel: { position: 'fixed', top: 0, right: 0, width: '400px', height: '100vh', backgroundColor: '#fff', zIndex: 9999, boxShadow: '-10px 0 30px rgba(0,0,0,0.15)', padding: '30px', overflowY: 'auto' },
  panelHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', borderBottom: '1px solid #eee', paddingBottom: '15px' },
  haltTitle: { fontSize: '1.6rem', fontWeight: '800', color: '#0f172a', margin: 0 },
  haltBadge: { display: 'inline-block', backgroundColor: '#fef2f2', color: '#991b1b', padding: '6px 12px', borderRadius: '20px', fontWeight: '700', fontSize: '0.85rem', marginBottom: '20px' },
  loaderContainer: { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '70%', gap: '15px' },
  aiText: {
    fontSize: '0.9rem',
    color: '#1e3a8a',
    lineHeight: '1.6',
    whiteSpace: 'pre-wrap',
    textAlign: 'left', // Force left alignment
    fontWeight: '600', // Makes the body text bolder
    margin: 0
  },
  detailsBody: {
    color: '#334155',
    fontSize: '0.95rem',
    lineHeight: '1.7',
    textAlign: 'left', // Force left alignment for the side panel
    whiteSpace: 'pre-wrap'
  },
};

export default App;