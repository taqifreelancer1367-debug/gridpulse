import { useState, useEffect } from 'react';
import './App.css';

function App() {
  const [stations, setStations] = useState([]);
  const [city, setCity] = useState('');
  const [error, setError] = useState('');

  const [userid, setUserid] = useState('2');
  const [vehicle, setVehicle] = useState('1');
  const [chargerid, setChargerid] = useState('1');
  const [slotstart, setSlotstart] = useState('');
  const [endslot, setEndslot] = useState('');
  const [statusmessage, SetStatusmessage] = useState('');

  async function handelbooking(e) {
    e.preventDefault();
    SetStatusmessage('');

    try {
      const url = 'http://localhost:5000/api/reservations';
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          user_id: Number(userid),
          charger_id: Number(chargerid),
          vehicle_id: Number(vehicle),
          slot_start: slotstart,
          slot_end: endslot,
        }),
      });

      const data = await res.json();

      if (res.status === 201) {
        SetStatusmessage('reservation confirmed 201');
      } else {
        SetStatusmessage(data.message || `Status ${res.status}`);
      }
    } catch (err) {
      SetStatusmessage(err.message);
    }
  }

  useEffect(() => {
    async function loadStations() {
      try {
        let url = 'http://localhost:5000/api/stations';
        if (city) {
          url = `http://localhost:5000/api/stations?city=${city}`;
        }
        const res = await fetch(url);
        if (!res.ok) {
          throw new Error('Failed to fetch stations');
        }
        const data = await res.json();
        setStations(data);
        setError('');
      } catch (err) {
        setError(err.message);
      }
    }

    loadStations();
  }, [city]);

  return (
    <>
      <div>
        <h1>GridPulse Stations</h1>

        <select value={city} onChange={(e) => setCity(e.target.value)}>
          <option value="">All Cities</option>
          <option value="Lahore">Lahore</option>
          <option value="Islamabad">Islamabad</option>
          <option value="Karachi">Karachi</option>
        </select>

        {error && <p>{error}</p>}

        <ul>
          {stations.map((station, index) => (
            <li key={`${station.station_id}-${station.charger_id ?? index}`}>
              {station.station_name} - {station.city}
            </li>
          ))}
        </ul>
      </div>

      <form onSubmit={handelbooking}>
        <div>
          <label>User ID: </label>
          <input
            type="number"
            value={userid}
            onChange={(e) => setUserid(e.target.value)}
            required
          />
        </div>
        <div>
          <label>Charger ID: </label>
          <input
            type="number"
            value={chargerid}
            onChange={(e) => setChargerid(e.target.value)}
            required
          />
        </div>
        <div>
          <label>Vehicle ID: </label>
          <input
            type="number"
            value={vehicle}
            onChange={(e) => setVehicle(e.target.value)}
            required
          />
        </div>
        <div>
          <label>Slot Start: </label>
          <input
            type="datetime-local"
            value={slotstart}
            onChange={(e) => setSlotstart(e.target.value)}
            required
          />
        </div>
        <div>
          <label>Slot End: </label>
          <input
            type="datetime-local"
            value={endslot}
            onChange={(e) => setEndslot(e.target.value)}
            required
          />
        </div>
        <button type="submit">Book Slot</button>
      </form>

      {statusmessage && <p>{statusmessage}</p>}
    </>
  );
}

export default App;