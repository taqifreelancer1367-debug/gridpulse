import { useState,useEffect} from 'react'
import './App.css'

function App() {
const [stations, setStations] = useState([]);
  const [error, setError] = useState("");
  useEffect(() => {
    async function loadStations() {
      try {
        const res = await fetch("http://localhost:5000/api/stations");
        if (!res.ok) {
          throw new Error("Failed to fetch stations");
        }
        const data = await res.json();
        setStations(data);
      } catch (err) {
        setError(err.message);
      }
    }

    loadStations();
  }, []);

  return (
    <>
    <div>
      <h1>GridPulse Stations</h1>
      {error && <p>{error}</p>}
      <ul>
        {stations.map((station) => (
          <li key={station.station_id}>
            {station.name} - {station.city}
          </li>
        ))}
      </ul>
    </div>
    </>
  )
}

export default App
