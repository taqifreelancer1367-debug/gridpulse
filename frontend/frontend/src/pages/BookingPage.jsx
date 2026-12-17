import { useState, useEffect } from 'react';

const API_BASE = 'http://localhost:5000/api';

export default function BookingPage({
  currentUser,
  chargers,
  onBookingSuccess,
  onNavigateHome,
  setStatusMessage,
}) {
  const [vehicles, setVehicles] = useState([]);
  const [selectedChargerId, setSelectedChargerId] = useState('');
  const [selectedVehicleId, setSelectedVehicleId] = useState('');
  const [slotStart, setSlotStart] = useState('');
  const [slotEnd, setSlotEnd] = useState('');

  const [showAddVehicle, setShowAddVehicle] = useState(false);
  const [makeModel, setMakeModel] = useState('');
  const [plateNumber, setPlateNumber] = useState('');
  const [batteryKwh, setBatteryKwh] = useState('60');
  const [connectorType, setConnectorType] = useState('CCS2');

  const availableChargers = chargers.filter((c) => !c.status || c.status === 'Available');
  const selectedCharger = chargers.find(
    (c) => String(c.charger_id) === String(selectedChargerId)
  );

  async function loadVehicles() {
    if (!currentUser?.user_id) {
      setVehicles([]);
      setSelectedVehicleId('');
      return;
    }
    try {
      const res = await fetch(`${API_BASE}/vehicles/${currentUser.user_id}`);
      if (!res.ok) return;
      const data = await res.json();
      const list = Array.isArray(data) ? data : [];
      setVehicles(list);
      if (list.length > 0 && !list.some((v) => String(v.vehicle_id) === String(selectedVehicleId))) {
        setSelectedVehicleId(String(list[0].vehicle_id));
      }
    } catch (err) {
      console.error('Failed to load vehicles', err);
    }
  }

  useEffect(() => {
    loadVehicles();
  }, [currentUser?.user_id]);

  async function handleAddVehicle(e) {
    e.preventDefault();
    setStatusMessage('');
    if (!currentUser) return;

    try {
      const res = await fetch(`${API_BASE}/vehicles`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: Number(currentUser.user_id),
          make_model: makeModel,
          plate_number: plateNumber,
          battery_capacity_kwh: Number(batteryKwh),
          connector_type: connectorType,
        }),
      });
      const data = await res.json();

      if (res.ok && data.vehicle) {
        setStatusMessage(
          `Vehicle registered: ${data.vehicle.make_model} (${data.vehicle.plate_number})`
        );
        setMakeModel('');
        setPlateNumber('');
        setShowAddVehicle(false);
        await loadVehicles();
        setSelectedVehicleId(String(data.vehicle.vehicle_id));
      } else {
        setStatusMessage(data.message || `Error ${res.status}`);
      }
    } catch (err) {
      setStatusMessage(err.message);
    }
  }

  async function handleBookSlot(e) {
    e.preventDefault();
    setStatusMessage('');

    if (!currentUser) {
      setStatusMessage('Please log in on the Home page before booking.');
      onNavigateHome();
      return;
    }
    if (!selectedChargerId) {
      setStatusMessage('Select an available charger port first.');
      return;
    }
    if (!selectedVehicleId) {
      setStatusMessage('Select or add a vehicle first.');
      return;
    }

    const start = new Date(slotStart);
    const end = new Date(slotEnd);
    const now = new Date();

    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      setStatusMessage('Enter valid start and end times.');
      return;
    }
    if (start < new Date(now.getTime() - 60 * 1000)) {
      setStatusMessage('Slot Start cannot be in the past.');
      return;
    }
    if (end <= start) {
      setStatusMessage('Slot End must be after Slot Start.');
      return;
    }

    try {
      const res = await fetch(`${API_BASE}/reservations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: Number(currentUser.user_id),
          charger_id: Number(selectedChargerId),
          vehicle_id: Number(selectedVehicleId),
          slot_start: slotStart,
          slot_end: slotEnd,
        }),
      });
      const data = await res.json();

      if (res.status === 201) {
        setStatusMessage('Reservation confirmed.');
        setSlotStart('');
        setSlotEnd('');
        await onBookingSuccess();
      } else {
        setStatusMessage(data.message || `Status ${res.status}`);
      }
    } catch (err) {
      setStatusMessage(err.message);
    }
  }

  if (!currentUser) {
    return (
      <section>
        <h2>Book a Charging Slot</h2>
        <p>
          Booking is locked for guests.{' '}
          <button type="button" onClick={onNavigateHome}>
            Go to Home to Login / Register
          </button>
        </p>
      </section>
    );
  }

  return (
    <section>
      <h2>Book a Charging Slot</h2>
      <p>
        Driver: <strong>{currentUser.full_name}</strong> (User #{currentUser.user_id})
      </p>

      {/* Step A: Pick Charger Port */}
      <div>
        <h3>1. Select Available Charger Port ({availableChargers.length} available)</h3>
        {availableChargers.length === 0 ? (
          <p>No ports are currently available.</p>
        ) : (
          <ul>
            {availableChargers.map((c) => {
              const isSelected = String(c.charger_id) === String(selectedChargerId);
              return (
                <li key={c.charger_id}>
                  <button
                    type="button"
                    onClick={() => setSelectedChargerId(String(c.charger_id))}
                    style={{ fontWeight: isSelected ? 'bold' : 'normal' }}
                  >
                    {isSelected ? '✓ Selected: ' : 'Select '}
                    Port #{c.charger_id} ({c.connector_type ?? 'Port'},{' '}
                    {c.power_rating_kw ?? '?'} kW)
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Step B: Pick or Register Vehicle */}
      <div style={{ marginTop: '12px' }}>
        <h3>2. Select Vehicle</h3>
        {vehicles.length > 0 ? (
          <select
            value={selectedVehicleId}
            onChange={(e) => setSelectedVehicleId(e.target.value)}
          >
            {vehicles.map((v) => (
              <option key={v.vehicle_id} value={v.vehicle_id}>
                {v.make_model} ({v.plate_number}) — {v.connector_type}
              </option>
            ))}
          </select>
        ) : (
          <span>No vehicle registered yet. </span>
        )}{' '}
        <button type="button" onClick={() => setShowAddVehicle((s) => !s)}>
          {showAddVehicle ? 'Cancel' : '+ Add Vehicle'}
        </button>

        {showAddVehicle && (
          <form onSubmit={handleAddVehicle} style={{ marginTop: '8px' }}>
            <div>
              <label>Make & Model: </label>
              <input
                type="text"
                placeholder="e.g. BYD Atto 3"
                value={makeModel}
                onChange={(e) => setMakeModel(e.target.value)}
                required
              />
            </div>
            <div>
              <label>Plate Number: </label>
              <input
                type="text"
                placeholder="e.g. LEB-24-901"
                value={plateNumber}
                onChange={(e) => setPlateNumber(e.target.value)}
                required
              />
            </div>
            <div>
              <label>Battery (kWh): </label>
              <input
                type="number"
                min="1"
                max="500"
                step="0.01"
                value={batteryKwh}
                onChange={(e) => setBatteryKwh(e.target.value)}
                required
              />
            </div>
            <div>
              <label>Connector: </label>
              <select value={connectorType} onChange={(e) => setConnectorType(e.target.value)}>
                <option value="Type 2">Type 2</option>
                <option value="CCS2">CCS2</option>
                <option value="CHAdeMO">CHAdeMO</option>
                <option value="GB/T">GB/T</option>
              </select>
            </div>
            <button type="submit">Save Vehicle</button>
          </form>
        )}
      </div>

      {/* Step C: Pick Time Window & Submit */}
      <div style={{ marginTop: '12px' }}>
        <h3>3. Choose Time Window</h3>
        <form onSubmit={handleBookSlot}>
          <div>
            <label>Selected Charger: </label>
            <strong>
              {selectedCharger
                ? `Port #${selectedCharger.charger_id} (${selectedCharger.connector_type ?? 'Port'})`
                : 'None selected'}
            </strong>
          </div>
          <div>
            <label>Slot Start: </label>
            <input
              type="datetime-local"
              value={slotStart}
              onChange={(e) => setSlotStart(e.target.value)}
              required
            />
          </div>
          <div>
            <label>Slot End: </label>
            <input
              type="datetime-local"
              value={slotEnd}
              onChange={(e) => setSlotEnd(e.target.value)}
              required
            />
          </div>
          <button type="submit" disabled={!selectedChargerId || !selectedVehicleId}>
            Confirm Reservation
          </button>
        </form>
      </div>
    </section>
  );
}