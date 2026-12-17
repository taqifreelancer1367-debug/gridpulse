import { useState } from 'react';

const API_BASE = 'http://localhost:5000/api';

export default function HomePage({
  currentUser,
  stations,
  city,
  setCity,
  error,
  chargers,
  onAuthSuccess,
  onNavigate,
  setStatusMessage,
}) {
  const [authMode, setAuthMode] = useState('login'); // 'login' | 'register'
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [roleId, setRoleId] = useState('3'); // Default: EV Driver

  const availableChargers = chargers.filter((c) => !c.status || c.status === 'Available');

  async function handleAuthSubmit(e) {
    e.preventDefault();
    setStatusMessage('');

    const endpoint =
      authMode === 'register' ? `${API_BASE}/auth/register` : `${API_BASE}/auth/login`;

    const payload =
      authMode === 'register'
        ? {
            full_name: fullName.trim(),
            email: email.trim(),
            phone: phone.trim(),
            password,
            role_id: Number(roleId),
          }
        : { email: email.trim(), password };

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (res.ok && data.user) {
        setPassword('');
        onAuthSuccess(data.user, `${data.message} — Welcome, ${data.user.full_name}!`);
      } else {
        setStatusMessage(data.message || `Authentication failed (${res.status})`);
      }
    } catch (err) {
      setStatusMessage(err.message);
    }
  }

  return (
    <section>
      <h2>Welcome to GridPulse EV Charging Network</h2>
      <p>
        Live network overview: <strong>{stations.length}</strong> station entries |{' '}
        <strong>{availableChargers.length}</strong> of <strong>{chargers.length}</strong> ports
        currently available
      </p>

      {/* Top Split: Live Public Network Data + Login/Register (or Quick Actions) */}
      <div style={{ display: 'flex', gap: '24px', flexWrap: 'wrap', alignItems: 'flex-start' }}>
        {/* Left: Public Live Stations & Ports */}
        <div style={{ flex: '1 1 360px', border: '1px solid #444', padding: '12px' }}>
          <h3>Live Charging Stations</h3>
          <div style={{ marginBottom: '8px' }}>
            <label>Filter by City: </label>
            <select value={city} onChange={(e) => setCity(e.target.value)}>
              <option value="">All Cities</option>
              <option value="Lahore">Lahore</option>
              <option value="Islamabad">Islamabad</option>
              <option value="Karachi">Karachi</option>
            </select>
          </div>

          {error && <p>{error}</p>}

          {stations.length === 0 ? (
            <p>No stations found for this city.</p>
          ) : (
            <ul>
              {stations.map((station, index) => (
                <li key={`${station.station_id}-${station.charger_id ?? index}`}>
                  <strong>{station.station_name}</strong> — {station.city}
                  {station.address ? ` (${station.address})` : ''}
                </li>
              ))}
            </ul>
          )}

          <h4>Available Ports Ready Now ({availableChargers.length})</h4>
          {availableChargers.length === 0 ? (
            <p>All ports are currently occupied or offline.</p>
          ) : (
            <ul>
              {availableChargers.map((c) => (
                <li key={c.charger_id}>
                  Port #{c.charger_id} — {c.connector_type ?? 'Standard'} (
                  {c.power_rating_kw ?? '?'} kW) [Available]
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Right: Login / Register Box OR Signed-In Quick Actions */}
        <div style={{ flex: '1 1 320px', border: '1px solid #444', padding: '12px' }}>
          {currentUser ? (
            <div>
              <h3>Signed In — Ready to Charge</h3>
              <p>
                <strong>{currentUser.full_name}</strong> ({currentUser.role_name}, ID #
                {currentUser.user_id})
              </p>
              <p>Choose an action below:</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <button type="button" onClick={() => onNavigate('booking')}>
                  Go to Slot Booking & Vehicles →
                </button>
                <button type="button" onClick={() => onNavigate('sessions')}>
                  Go to Reservations & Sessions →
                </button>
                <button type="button" onClick={() => onNavigate('billing')}>
                  Go to Wallet & Invoices →
                </button>
              </div>
            </div>
          ) : (
            <div>
              <h3>Sign In or Create Account</h3>
              <p>Browse live stations freely, or sign in to reserve a port and manage billing.</p>

              <div style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}>
                <button
                  type="button"
                  onClick={() => setAuthMode('login')}
                  style={{ fontWeight: authMode === 'login' ? 'bold' : 'normal' }}
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => setAuthMode('register')}
                  style={{ fontWeight: authMode === 'register' ? 'bold' : 'normal' }}
                >
                  Register
                </button>
              </div>

              <form onSubmit={handleAuthSubmit}>
                {authMode === 'register' && (
                  <>
                    <div style={{ marginBottom: '8px' }}>
                      <label>Full Name: </label>
                      <input
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        required
                      />
                    </div>
                    <div style={{ marginBottom: '8px' }}>
                      <label>Phone: </label>
                      <input
                        type="text"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                      />
                    </div>
                    <div style={{ marginBottom: '8px' }}>
                      <label>Role: </label>
                      <select value={roleId} onChange={(e) => setRoleId(e.target.value)}>
                        <option value="3">EV Driver / Fleet Manager (role_id = 3)</option>
                        <option value="2">Station Operator / Technician (role_id = 2)</option>
                        <option value="1">System Admin (role_id = 1)</option>
                      </select>
                    </div>
                  </>
                )}

                <div style={{ marginBottom: '8px' }}>
                  <label>Email: </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
                <div style={{ marginBottom: '8px' }}>
                  <label>Password: </label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>

                <button type="submit">
                  {authMode === 'register' ? 'Create Account & Continue' : 'Login & Continue'}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}