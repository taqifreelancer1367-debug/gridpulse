import { useState } from 'react';

const API_BASE = 'http://localhost:5000/api';

export default function SessionsPage({
  currentUser,
  reservations,
  sessions,
  onRefreshAll,
  onNavigateHome,
  setStatusMessage,
}) {
  const [startSoc, setStartSoc] = useState('20');
  const [endSocInputs, setEndSocInputs] = useState({});
  const [kwhInputs, setKwhInputs] = useState({});

  if (!currentUser) {
    return (
      <section>
        <h2>Reservations & Charging Sessions</h2>
        <p>
          Please{' '}
          <button type="button" onClick={onNavigateHome}>
            log in on the Home page
          </button>{' '}
          to view and manage reservations or charging sessions.
        </p>
      </section>
    );
  }

  const isStaff =
    Number(currentUser.role_id) === 1 || Number(currentUser.role_id) === 2;

  const visibleReservations = isStaff
    ? reservations
    : reservations.filter((r) => Number(r.user_id) === Number(currentUser.user_id));

  const visibleSessions = isStaff
    ? sessions
    : sessions.filter((s) => {
        const match = reservations.find((r) => r.reservation_id === s.reservation_id);
        return match && Number(match.user_id) === Number(currentUser.user_id);
      });

  async function handleStartSession(reservationItem) {
    setStatusMessage('');
    if (!isStaff && Number(reservationItem.user_id) !== Number(currentUser.user_id)) {
      setStatusMessage('Access denied: you can only start your own reservations.');
      return;
    }

    const soc = Number(startSoc);
    if (Number.isNaN(soc) || soc < 0 || soc > 99) {
      setStatusMessage('Starting Battery SoC must be between 0% and 99%.');
      return;
    }

    try {
      const res = await fetch(`${API_BASE}/sessions/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reservation_id: reservationItem.reservation_id,
          start_soc: soc,
        }),
      });
      const data = await res.json();

      if (res.ok) {
        setStatusMessage(data.message || 'Charging session started');
        await onRefreshAll();
      } else {
        setStatusMessage(data.message || `Status ${res.status}`);
      }
    } catch (err) {
      setStatusMessage(err.message);
    }
  }

  async function handleCancelReservation(reservationItem) {
    setStatusMessage('');
    if (!isStaff && Number(reservationItem.user_id) !== Number(currentUser.user_id)) {
      setStatusMessage('Access denied: you can only cancel your own reservations.');
      return;
    }

    try {
      const res = await fetch(
        `${API_BASE}/reservations/${reservationItem.reservation_id}/cancel`,
        { method: 'PATCH' }
      );
      const data = await res.json();

      if (res.ok) {
        setStatusMessage(data.message || 'Reservation cancelled');
        await onRefreshAll();
      } else {
        setStatusMessage(data.message || `Status ${res.status}`);
      }
    } catch (err) {
      setStatusMessage(err.message);
    }
  }

  async function handleEndSession(sessionItem) {
    setStatusMessage('');
    const endSocVal = Number(endSocInputs[sessionItem.session_id] ?? 80);
    const kwhVal = Number(kwhInputs[sessionItem.session_id] ?? 15);

    if (
      Number.isNaN(endSocVal) ||
      endSocVal < Number(sessionItem.start_soc) ||
      endSocVal > 100
    ) {
      setStatusMessage(`End SoC must be between ${sessionItem.start_soc}% and 100%.`);
      return;
    }
    if (Number.isNaN(kwhVal) || kwhVal <= 0) {
      setStatusMessage('Energy consumed (kWh) must be greater than 0.');
      return;
    }

    try {
      const res = await fetch(`${API_BASE}/sessions/${sessionItem.session_id}/end`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          end_soc: endSocVal,
          energy_consumed_kwh: kwhVal,
        }),
      });
      const data = await res.json();

      if (res.ok) {
        const billText =
          data.invoice_id != null
            ? ` | Invoice #${data.invoice_id}: ${data.total_amount} PKR (${data.invoice_status})`
            : '';
        setStatusMessage(`${data.message || 'Charging session completed'}${billText}`);
        await onRefreshAll();
      } else {
        setStatusMessage(data.message || `Status ${res.status}`);
      }
    } catch (err) {
      setStatusMessage(err.message);
    }
  }

  return (
    <section>
      <h2>
        {isStaff
          ? 'Network Reservations & Sessions (Staff View)'
          : 'My Reservations & Charging Sessions'}
      </h2>

      <div>
        <h3>Reservations ({visibleReservations.length})</h3>
        <div style={{ marginBottom: '8px' }}>
          <label>Starting Battery SoC (%): </label>
          <input
            type="number"
            min="0"
            max="99"
            value={startSoc}
            onChange={(e) => setStartSoc(e.target.value)}
          />
        </div>

        {visibleReservations.length === 0 ? (
          <p>No reservations found.</p>
        ) : (
          <ul>
            {visibleReservations.map((r) => (
              <li key={r.reservation_id}>
                Res #{r.reservation_id} | Charger #{r.charger_id} | Vehicle #{r.vehicle_id} | User #
                {r.user_id} | {r.slot_start} → {r.slot_end} ({r.status ?? 'Confirmed'}){' '}
                {r.status === 'Confirmed' && (
                  <button type="button" onClick={() => handleStartSession(r)}>
                    Start Session
                  </button>
                )}{' '}
                {(!r.status || r.status === 'Confirmed' || r.status === 'Active') && (
                  <button type="button" onClick={() => handleCancelReservation(r)}>
                    Cancel Reservation
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div style={{ marginTop: '16px' }}>
        <h3>Charging Sessions ({visibleSessions.length})</h3>
        {visibleSessions.length === 0 ? (
          <p>No charging sessions yet.</p>
        ) : (
          <ul>
            {visibleSessions.map((s) => (
              <li key={s.session_id}>
                Session #{s.session_id} | Res #{s.reservation_id ?? '-'} | Charger #{s.charger_id}{' '}
                | Vehicle #{s.vehicle_id} | SoC: {s.start_soc}% → {s.end_soc ?? 'Active'}% |
                Energy: {s.energy_consumed_kwh ?? 0} kWh{' '}
                {!s.end_time && (
                  <>
                    <input
                      type="number"
                      min={s.start_soc}
                      max="100"
                      placeholder="End SoC %"
                      value={endSocInputs[s.session_id] ?? ''}
                      onChange={(e) =>
                        setEndSocInputs((prev) => ({
                          ...prev,
                          [s.session_id]: e.target.value,
                        }))
                      }
                    />
                    <input
                      type="number"
                      min="0.1"
                      step="0.1"
                      placeholder="kWh"
                      value={kwhInputs[s.session_id] ?? ''}
                      onChange={(e) =>
                        setKwhInputs((prev) => ({
                          ...prev,
                          [s.session_id]: e.target.value,
                        }))
                      }
                    />
                    <button type="button" onClick={() => handleEndSession(s)}>
                      End Session & Bill
                    </button>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}