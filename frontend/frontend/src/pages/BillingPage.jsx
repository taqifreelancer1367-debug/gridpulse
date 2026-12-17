import { useState } from 'react';

const API_BASE = 'http://localhost:5000/api';

export default function BillingPage({
  currentUser,
  wallet,
  transactions,
  invoices,
  onBillingUpdated,
  onNavigateHome,
  setStatusMessage,
}) {
  const [topupAmount, setTopupAmount] = useState('1000');

  if (!currentUser) {
    return (
      <section>
        <h2>Wallet, Invoices & Transaction Ledger</h2>
        <p>
          Signed out — go to the{' '}
          <button type="button" onClick={onNavigateHome}>
            Home page
          </button>{' '}
          to log in or register.
        </p>
      </section>
    );
  }
  async function handlePayInvoice(invoiceId) {
  setStatusMessage('');
  try {
    const res = await fetch(`${API_BASE}/wallets/pay-invoice`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user_id: Number(currentUser.user_id),
        invoice_id: Number(invoiceId),
      }),
    });
    const data = await res.json();

    if (res.ok) {
      setStatusMessage(data.message || 'Invoice paid');
      await onBillingUpdated(currentUser.user_id);
    } else {
      setStatusMessage(data.message || `Status ${res.status}`);
    }
  } catch (err) {
    setStatusMessage(err.message);
  }
}

  async function handleTopUp(e) {
    e.preventDefault();
    setStatusMessage('');

    const amount = Number(topupAmount);
    if (Number.isNaN(amount) || amount <= 0 || amount > 100000) {
      setStatusMessage('Enter a valid top-up amount between 1 and 100,000 PKR.');
      return;
    }

    try {
      const res = await fetch(`${API_BASE}/wallets/topup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: Number(currentUser.user_id),
          amount,
        }),
      });
      const data = await res.json();

      if (res.ok) {
        setStatusMessage(
          data.reference_code
            ? `${data.message} (Ref: ${data.reference_code})`
            : data.message || 'Wallet topped up successfully'
        );
        await onBillingUpdated(currentUser.user_id);
      } else {
        setStatusMessage(data.message || `Status ${res.status}`);
      }
    } catch (err) {
      setStatusMessage(err.message);
    }
  }

  return (
    <section>
      <h2>Wallet, Invoices & Transaction Ledger</h2>

      <div>
        <h3>Wallet Balance</h3>
        <p>
          Account: <strong>{currentUser.full_name}</strong> (User #{currentUser.user_id}) —{' '}
          Balance:{' '}
          <strong>
            {wallet ? `${wallet.balance} ${wallet.currency || 'PKR'}` : 'Loading...'}
          </strong>
        </p>
        <form onSubmit={handleTopUp}>
          <input
            type="number"
            min="1"
            max="100000"
            step="0.01"
            value={topupAmount}
            onChange={(e) => setTopupAmount(e.target.value)}
            required
          />
          <button type="submit">Top Up Wallet (PKR)</button>
        </form>
      </div>

      <div style={{ marginTop: '16px' }}>
        <h3>Invoices ({invoices.length})</h3>
        {invoices.length === 0 ? (
          <p>No invoices generated yet.</p>
        ) : (
          <ul>
            {invoices.map((inv) => (
              <li key={inv.invoice_id}>
                Invoice #{inv.invoice_id} | Session #{inv.session_id} | {inv.energy_kwh} kWh @{' '}
                {inv.rate_per_kwh} {inv.currency}/kWh ={' '}
                <strong>
                  {inv.total_amount} {inv.currency}
                </strong>{' '}
                ({inv.status})
                {inv.status !== 'Paid' && (
  <button type="button" onClick={() => handlePayInvoice(inv.invoice_id)}>
    Pay Invoice
  </button>
)}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div style={{ marginTop: '16px' }}>
        <h3>Wallet Transaction History ({transactions.length})</h3>
        {transactions.length === 0 ? (
          <p>No wallet transactions yet.</p>
        ) : (
          <ul>
            {transactions.map((txn) => (
              <li key={txn.transaction_id}>
                [{txn.txn_type}] {txn.amount} PKR | Ref: {txn.reference_code} | {txn.description}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}