import React, { useState, useEffect } from 'react';
import { 
  Plus, 
  Trash2, 
  CreditCard, 
  Search, 
  Filter, 
  CheckCircle, 
  Printer,
  XCircle,
  AlertCircle
} from 'lucide-react';

const POS = ({ apiUrl, token }) => {
  // Payment Form States
  const [playerNames, setPlayerNames] = useState(['']); // array of string names
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [successData, setSuccessData] = useState(null); // stores processed invoice data
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState('');

  // Transactions list states
  const [transactions, setTransactions] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [methodFilter, setMethodFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [listLoading, setListLoading] = useState(true);

  // Daily Summary metrics
  const [posStats, setPosStats] = useState({
    revenueToday: 0,
    refundsToday: 0,
    transactionsCountToday: 0,
    playersCountToday: 0,
  });

  const fetchTransactionsAndStats = async () => {
    try {
      const headers = { Authorization: `Bearer ${token}` };
      
      // Fetch transaction list with query params
      const listParams = new URLSearchParams({
        search: searchQuery,
        method: methodFilter,
        status: statusFilter,
      });

      const [txRes, statsRes] = await Promise.all([
        fetch(`${apiUrl}/api/pos/transactions?${listParams.toString()}`, { headers }),
        fetch(`${apiUrl}/api/pos/stats`, { headers }),
      ]);

      if (!txRes.ok || !statsRes.ok) {
        throw new Error('Failed to fetch transactions');
      }

      const txData = await txRes.json();
      const statsData = await statsRes.json();

      setTransactions(txData);
      setPosStats(statsData);
    } catch (err) {
      console.error(err);
    } finally {
      setListLoading(false);
    }
  };

  useEffect(() => {
    fetchTransactionsAndStats();
  }, [apiUrl, searchQuery, methodFilter, statusFilter]);

  // Form handlers
  const handleAddPlayerField = () => {
    setPlayerNames([...playerNames, '']);
  };

  const handleRemovePlayerField = (index) => {
    if (playerNames.length === 1) return;
    const next = [...playerNames];
    next.splice(index, 1);
    setPlayerNames(next);
  };

  const handlePlayerNameChange = (index, value) => {
    const next = [...playerNames];
    next[index] = value;
    setPlayerNames(next);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    
    // Filter empty inputs
    const validNames = playerNames.map(n => n.trim()).filter(n => n !== '');
    if (validNames.length === 0) {
      setFormError('Please enter at least one player name');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${apiUrl}/api/pos/payment`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          playerNames: validNames,
          paymentMethod,
          amountPaid: validNames.length * 100, // 100 pesos per player
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Payment processing failed');
      }

      // Success
      setSuccessData({
        payment: data.payment,
        players: data.players,
        tickets: data.tickets,
        timestamp: new Date().toLocaleString(),
      });
      setPlayerNames(['']);
      setPaymentMethod('cash');
      fetchTransactionsAndStats();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handlePrintReceipt = () => {
    window.print();
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Point of Sale (POS)</h1>
          <p className="page-subtitle">Process walk-in ticket sales, generate receipts, and review historical receipts.</p>
        </div>
      </div>

      {/* POS Metrics Header */}
      <div className="stats-grid" style={{ marginBottom: '2rem' }}>
        <div className="card stat-card">
          <div className="stat-icon" style={{ color: 'var(--success)' }}>₱</div>
          <div className="stat-info">
            <span className="stat-label">Gross Collected Today</span>
            <span className="stat-value">₱{posStats.revenueToday}</span>
          </div>
        </div>
        <div className="card stat-card">
          <div className="stat-icon danger">₱</div>
          <div className="stat-info">
            <span className="stat-label">Refunded Today</span>
            <span className="stat-value">₱{posStats.refundsToday}</span>
          </div>
        </div>
        <div className="card stat-card">
          <div className="stat-icon secondary">
            <CreditCard size={24} />
          </div>
          <div className="stat-info">
            <span className="stat-label">Transactions Count</span>
            <span className="stat-value">{posStats.transactionsCountToday}</span>
          </div>
        </div>
        <div className="card stat-card">
          <div className="stat-icon">
            <Plus size={24} />
          </div>
          <div className="stat-info">
            <span className="stat-label">New Players Admitted</span>
            <span className="stat-value">{posStats.playersCountToday}</span>
          </div>
        </div>
      </div>

      <div className="pos-layout">
        {/* POS Processing Panel */}
        <div>
          <div className="card">
            <h2 className="section-title">
              <CreditCard size={20} />
              <span>Charge Ticket</span>
            </h2>

            {formError && (
              <div className="alert alert-danger" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <AlertCircle size={18} />
                <span>{formError}</span>
              </div>
            )}

            {!successData ? (
              <form onSubmit={handleFormSubmit}>
                <div className="form-group">
                  <label className="form-label">Player Names (₱100 per player)</label>
                  <div className="player-names-input-container">
                    {playerNames.map((name, index) => (
                      <div key={index} className="player-name-row">
                        <input
                          type="text"
                          className="form-control"
                          placeholder={`Player #${index + 1} Name`}
                          value={name}
                          onChange={(e) => handlePlayerNameChange(index, e.target.value)}
                          required
                        />
                        {playerNames.length > 1 && (
                          <button
                            type="button"
                            className="btn btn-danger btn-icon"
                            onClick={() => handleRemovePlayerField(index)}
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ alignSelf: 'flex-start' }}
                    onClick={handleAddPlayerField}
                  >
                    <Plus size={16} />
                    <span>Add Player</span>
                  </button>
                </div>

                <div className="form-group">
                  <label className="form-label">Payment Method</label>
                  <select
                    className="form-control select-control"
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                  >
                    <option value="cash">Cash</option>
                    <option value="gcash">GCash (Mobile Wallet)</option>
                    <option value="card">Debit / Credit Card</option>
                  </select>
                </div>

                <div style={{ margin: '1.5rem 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>Total Charge:</span>
                  <span style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--primary)' }}>
                    ₱{playerNames.filter(n => n.trim() !== '').length * 100}
                  </span>
                </div>

                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ width: '100%', height: '48px' }}
                  disabled={loading}
                >
                  {loading ? 'Processing...' : 'Charge & Print Ticket'}
                </button>
              </form>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <div className="alert alert-success" style={{ width: '100%', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <CheckCircle size={18} />
                  <span>Charge successful! Player(s) automatically placed in queue.</span>
                </div>

                {/* Printable Receipt Node */}
                <div className="receipt" id="printable-receipt">
                  <div className="receipt-header">
                    <span className="receipt-title">RALLYQ VENUE</span>
                    <p style={{ fontSize: '0.75rem', color: '#666', marginTop: '0.25rem' }}>OPEN PLAY ADMISSION RECEIPT</p>
                  </div>

                  <div className="receipt-row">
                    <span>Date:</span>
                    <span>{successData.timestamp}</span>
                  </div>
                  <div className="receipt-row">
                    <span>Payment ID:</span>
                    <span style={{ fontSize: '0.8rem' }}>{successData.payment._id.slice(-8).toUpperCase()}</span>
                  </div>
                  <div className="receipt-row">
                    <span>Method:</span>
                    <span style={{ textTransform: 'uppercase' }}>{successData.payment.paymentMethod}</span>
                  </div>
                  
                  <div style={{ borderBottom: '1px dashed #000', margin: '0.75rem 0' }}></div>

                  <p style={{ fontWeight: 'bold', fontSize: '0.85rem', marginBottom: '0.5rem' }}>PLAYERS & TICKETS:</p>
                  {successData.players.map((p) => (
                    <div key={p._id} className="receipt-row">
                      <span>{p.name}</span>
                      <span style={{ fontWeight: 'bold' }}>{p.ticketNumber}</span>
                    </div>
                  ))}

                  <div style={{ borderBottom: '1px dashed #000', margin: '0.75rem 0' }}></div>

                  <div className="receipt-row" style={{ fontWeight: 'bold', fontSize: '1.1rem' }}>
                    <span>TOTAL PAID:</span>
                    <span>₱{successData.payment.amount}</span>
                  </div>

                  <div className="receipt-barcode">||||| | |||| | ||</div>

                  <div className="receipt-footer">
                    <p>Thank you for playing!</p>
                    <p>Please wait for your ticket call in the queue dashboard.</p>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '1rem', width: '100%', marginTop: '1.5rem' }}>
                  <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setSuccessData(null)}>
                    <Printer size={16} />
                    <span>Print Receipt</span>
                  </button>
                  <button className="btn btn-primary" style={{ flex: 1 }} onClick={() => setSuccessData(null)}>
                    <span>Next Sale</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Transactions log panel */}
        <div>
          <div className="card">
            <h2 className="section-title">
              <Printer size={20} />
              <span>Transaction History</span>
            </h2>

            {/* Filter and Search Bar */}
            <div className="filter-bar">
              <div style={{ position: 'relative', flex: 1 }}>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Search player or ticket..."
                  style={{ paddingLeft: '2.2rem', width: '100%' }}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                <Search size={16} style={{ position: 'absolute', left: '10px', top: '12px', color: 'var(--text-muted)' }} />
              </div>

              <select
                className="form-control select-control"
                style={{ width: '110px' }}
                value={methodFilter}
                onChange={(e) => setMethodFilter(e.target.value)}
              >
                <option value="all">Methods</option>
                <option value="cash">Cash</option>
                <option value="gcash">GCash</option>
                <option value="card">Card</option>
              </select>

              <select
                className="form-control select-control"
                style={{ width: '110px' }}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="all">Statuses</option>
                <option value="completed">Paid</option>
                <option value="refunded">Refunded</option>
              </select>
            </div>

            {listLoading ? (
              <div style={{ color: 'var(--text-secondary)', padding: '2rem', textAlign: 'center' }}>Loading historical logs...</div>
            ) : transactions.length === 0 ? (
              <div style={{ color: 'var(--text-muted)', padding: '2rem', textAlign: 'center' }}>No matches found for search.</div>
            ) : (
              <div className="table-responsive">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Time</th>
                      <th>Ticket / Player</th>
                      <th>Amount</th>
                      <th>Method</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transactions.map((tx) => (
                      <tr key={tx._id}>
                        <td style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                          {new Date(tx.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </td>
                        <td>
                          {tx.players.map(p => (
                            <div key={p._id}>
                              <span style={{ fontWeight: 600 }}>{p.name}</span>
                              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block' }}>
                                {p.ticketNumber}
                              </span>
                            </div>
                          ))}
                        </td>
                        <td style={{ fontWeight: 'bold' }}>₱{tx.amount}</td>
                        <td style={{ textTransform: 'uppercase', fontSize: '0.8rem' }}>{tx.paymentMethod}</td>
                        <td>
                          <span className={`table-badge ${tx.status}`}>
                            {tx.status === 'completed' ? 'Paid' : 'Refunded'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default POS;
