import { useState, useEffect } from 'react';
import './App.css';
import HomePage from './pages/HomePage';
import BookingPage from './pages/BookingPage';
import SessionsPage from './pages/SessionsPage';
import BillingPage from './pages/BillingPage';

const API_BASE = 'http://localhost:5000/api';

function App() {
  const [activePage, setActivePage] = useState('home'); // 'home' | 'booking' | 'sessions' | 'billing'

  const [stations, setStations] = useState([]);
  const [city, setCity] = useState('');
  const [error, setError] = useState('');

  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const saved = localStorage.getItem('gridpulse_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [statusmessage, SetStatusmessage] = useState('');
  const [sessions, setSessions] = useState([]);
  const [charger, setCharger] = useState([]);
  const [reservation, setReservation] = useState([]);

  const [wallet, setWallet] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [invoices, setInvoices] = useState([]);

  function handleAuthSuccess(user, message) {
    setCurrentUser(user);
    localStorage.setItem('gridpulse_user', JSON.stringify(user));
    setWallet({
      wallet_id: user.wallet_id,
      user_id: user.user_id,
      balance: user.balance ?? '0.00',
      currency: user.currency ?? 'PKR',
    });
    SetStatusmessage(message || `Welcome, ${user.full_name}`);
  }

  function handleSignOut() {
    setCurrentUser(null);
    setWallet(null);
    setTransactions([]);
    setInvoices([]);
    localStorage.removeItem('gridpulse_user');
    SetStatusmessage('Signed out');
    setActivePage('home');
  }

  async function loadBillingData(uid = currentUser?.user_id) {
    if (!uid) {
      setWallet(null);
      setTransactions([]);
      setInvoices([]);
      return;
    }
    try {
      const [wRes, tRes, iRes] = await Promise.all([
        fetch(`${API_BASE}/wallets/${uid}`),
        fetch(`${API_BASE}/wallets/${uid}/transactions`),
        fetch(`${API_BASE}/wallets/${uid}/invoices`),
      ]);

      if (wRes.ok) {
        const wData = await wRes.json();
        setWallet(wData);
        setCurrentUser((prev) => {
          if (!prev || String(prev.user_id) !== String(uid)) return prev;
          const updated = { ...prev, balance: wData.balance, currency: wData.currency };
          localStorage.setItem('gridpulse_user', JSON.stringify(updated));
          return updated;
        });
      }
      if (tRes.ok) {
        const tData = await tRes.json();
        setTransactions(Array.isArray(tData) ? tData : []);
      }
      if (iRes.ok) {
        const iData = await iRes.json();
        setInvoices(Array.isArray(iData) ? iData : []);
      }
    } catch (err) {
      console.error('cannot load billing data', err);
    }
  }

  async function loadSessions() {
    try {
      const res = await fetch(`${API_BASE}/sessions`);
      if (!res.ok) return;
      const data = await res.json();
      setSessions(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('cannot load sessions', err);
    }
  }

  async function loadcharger() {
    try {
      const res = await fetch(`${API_BASE}/chargers`);
      if (!res.ok) return;
      const data = await res.json();
      setCharger(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('cannot load charger', err);
    }
  }

  async function loadreservations() {
    try {
      const res = await fetch(`${API_BASE}/reservations`);
      if (!res.ok) return;
      const data = await res.json();
      setReservation(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('cannot load reservations', err);
    }
  }

  async function refreshAllOperations() {
    await Promise.all([
      loadreservations(),
      loadSessions(),
      loadcharger(),
      loadBillingData(currentUser?.user_id),
    ]);
  }

  useEffect(() => {
    async function loadStations() {
      try {
        const url = city ? `${API_BASE}/stations?city=${city}` : `${API_BASE}/stations`;
        const res = await fetch(url);
        if (!res.ok) throw new Error('Failed to fetch stations');
        const data = await res.json();
        setStations(data);
        setError('');
      } catch (err) {
        setError(err.message);
      }
    }
    loadStations();
  }, [city]);

  useEffect(() => {
    loadreservations();
    loadcharger();
    loadSessions();
  }, []);

  useEffect(() => {
    loadBillingData(currentUser?.user_id);
  }, [currentUser?.user_id]);

  return (
    <>
      <header style={{ marginBottom: '16px', borderBottom: '1px solid #444', paddingBottom: '10px' }}>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '8px' }}>
          <button type="button" onClick={() => setActivePage('home')}>
            1. Home {activePage === 'home' ? '●' : ''}
          </button>
          <button type="button" onClick={() => setActivePage('booking')}>
            2. Booking {activePage === 'booking' ? '●' : ''}
          </button>
          <button type="button" onClick={() => setActivePage('sessions')}>
            3. Sessions {activePage === 'sessions' ? '●' : ''}
          </button>
          <button type="button" onClick={() => setActivePage('billing')}>
            4. Wallet & Invoices {activePage === 'billing' ? '●' : ''}
          </button>
        </div>

        {currentUser ? (
          <div>
            Signed in as <strong>{currentUser.full_name}</strong> ({currentUser.role_name} | ID #
            {currentUser.user_id}) | Wallet:{' '}
            <strong>
              {wallet ? `${wallet.balance} ${wallet.currency || 'PKR'}` : '0.00 PKR'}
            </strong>{' '}
            <button type="button" onClick={handleSignOut}>
              Sign Out
            </button>
          </div>
        ) : (
          <div>Guest Mode — Sign in on the Home page to unlock Booking, Sessions, and Wallet.</div>
        )}
      </header>

      {statusmessage && <p>{statusmessage}</p>}

      {activePage === 'home' && (
        <HomePage
          currentUser={currentUser}
          stations={stations}
          city={city}
          setCity={setCity}
          error={error}
          chargers={charger}
          onAuthSuccess={handleAuthSuccess}
          onNavigate={setActivePage}
          setStatusMessage={SetStatusmessage}
        />
      )}

      {activePage === 'booking' && (
        <BookingPage
          currentUser={currentUser}
          chargers={charger}
          onBookingSuccess={async () => {
            await Promise.all([loadreservations(), loadcharger()]);
            setActivePage('sessions');
          }}
          onNavigateHome={() => setActivePage('home')}
          setStatusMessage={SetStatusmessage}
        />
      )}

      {activePage === 'sessions' && (
        <SessionsPage
          currentUser={currentUser}
          reservations={reservation}
          sessions={sessions}
          onRefreshAll={refreshAllOperations}
          onNavigateHome={() => setActivePage('home')}
          setStatusMessage={SetStatusmessage}
        />
      )}

      {activePage === 'billing' && (
        <BillingPage
          currentUser={currentUser}
          wallet={wallet}
          transactions={transactions}
          invoices={invoices}
          onBillingUpdated={loadBillingData}
          onNavigateHome={() => setActivePage('home')}
          setStatusMessage={SetStatusmessage}
        />
      )}
    </>
  );
}

export default App;