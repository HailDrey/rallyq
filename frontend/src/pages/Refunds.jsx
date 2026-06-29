import React, { useState } from 'react';
import { 
  Search, 
  RefreshCcw, 
  AlertCircle, 
  CheckCircle,
  HelpCircle,
  XCircle
} from 'lucide-react';

const Refunds = ({ apiUrl, token }) => {
  const [searchName, setSearchName] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Processing state
  const [refundingId, setRefundingId] = useState(null);
  const [refundReason, setRefundReason] = useState('Rain Refund Rule applied (played 2 games or less)');

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!searchName.trim()) return;

    setLoading(true);
    setError('');
    setSuccess('');
    setSearchResults([]);

    try {
      const response = await fetch(`${apiUrl}/api/reports/refund/search?name=${encodeURIComponent(searchName)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Failed to search players');
      }

      setSearchResults(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleProcessRefund = async (playerId) => {
    if (!window.confirm('Are you sure you want to process this refund? This will invalidate their ticket and remove them from active slots/queues.')) {
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const response = await fetch(`${apiUrl}/api/reports/refund`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          playerId,
          reason: refundReason,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Failed to process refund');
      }

      setSuccess(`Refund processed successfully for ${data.player.name}! Ticket status set to refunded.`);
      // Refresh results list
      setSearchResults(searchResults.filter(p => p._id !== playerId));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
      setRefundingId(null);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Rain Refunds Policy</h1>
          <p className="page-subtitle">Verify play statistics and process rain refunds. Eligibility: <strong>2 games or less played</strong>.</p>
        </div>
      </div>

      {error && (
        <div className="alert alert-danger" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="alert alert-success" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <CheckCircle size={18} style={{ color: 'var(--success)' }} />
          <span>{success}</span>
        </div>
      )}

      {/* Rain refund policy explanation */}
      <div className="card" style={{ display: 'flex', gap: '1rem', alignItems: 'center', marginBottom: '2.5rem', borderLeft: '4px solid var(--warning)', backgroundColor: 'rgba(255, 190, 11, 0.03)' }}>
        <HelpCircle size={32} style={{ color: 'var(--warning)', flexShrink: 0 }} />
        <div>
          <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--warning)', marginBottom: '0.2rem' }}>Rain Refund Rule Checklist</h3>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
            Under venue policies, customers are only eligible for a full/partial refund of their PHP 100 open play ticket in the event of heavy rain if they have completed <strong>2 matches or less</strong>. Any player with 3 or more logged matches cannot be refunded.
          </p>
        </div>
      </div>

      {/* Search Bar */}
      <div className="card" style={{ marginBottom: '2.5rem' }}>
        <form onSubmit={handleSearch} style={{ display: 'flex', gap: '1rem' }}>
          <div style={{ position: 'relative', flex: 1 }}>
            <input
              type="text"
              className="form-control"
              placeholder="Search player by name (e.g. Alice)..."
              style={{ paddingLeft: '2.5rem', width: '100%', height: '48px' }}
              value={searchName}
              onChange={(e) => setSearchName(e.target.value)}
              required
            />
            <Search size={20} style={{ position: 'absolute', left: '12px', top: '14px', color: 'var(--text-muted)' }} />
          </div>
          <button type="submit" className="btn btn-primary" style={{ height: '48px', padding: '0 2rem' }} disabled={loading}>
            <span>Search Player</span>
          </button>
        </form>
      </div>

      {/* Search results layout */}
      {searchResults.length > 0 && (
        <div className="card">
          <h2 className="section-title">
            <RefreshCcw size={20} />
            <span>Search Results</span>
          </h2>

          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Player Name</th>
                  <th>Ticket Number</th>
                  <th>Games Played</th>
                  <th>Payment Detail</th>
                  <th>Eligibility</th>
                  <th style={{ textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {searchResults.map((player) => {
                  const eligible = player.isEligible;
                  return (
                    <tr key={player._id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{player.name}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Status: {player.status}</div>
                      </td>
                      <td style={{ fontFamily: 'monospace', fontWeight: 'bold' }}>{player.ticketNumber}</td>
                      <td style={{ fontSize: '1.05rem', fontWeight: 800 }}>
                        {player.gamesPlayed} {player.gamesPlayed === 1 ? 'game' : 'games'}
                      </td>
                      <td>
                        {player.payment ? (
                          <div>
                            <span style={{ fontWeight: 600 }}>₱{player.payment.amount}</span>
                            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block', textTransform: 'uppercase' }}>
                              Method: {player.payment.paymentMethod}
                            </span>
                          </div>
                        ) : (
                          <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>No payment linked</span>
                        )}
                      </td>
                      <td>
                        {eligible ? (
                          <span className="table-badge completed" style={{ fontSize: '0.8rem' }}>
                            Eligible (≤ 2)
                          </span>
                        ) : (
                          <span className="table-badge refunded" style={{ fontSize: '0.8rem' }}>
                            Not Eligible (&gt; 2)
                          </span>
                        )}
                      </td>
                      <td>
                        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                          {refundingId === player._id ? (
                            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                              <input
                                type="text"
                                className="form-control"
                                style={{ padding: '0.4rem 0.75rem', fontSize: '0.85rem', width: '220px' }}
                                placeholder="Refund reason..."
                                value={refundReason}
                                onChange={(e) => setRefundReason(e.target.value)}
                              />
                              <button 
                                className="btn btn-primary" 
                                style={{ padding: '0.4rem 0.75rem', fontSize: '0.85rem' }}
                                onClick={() => handleProcessRefund(player._id)}
                              >
                                Confirm
                              </button>
                              <button 
                                className="btn btn-secondary" 
                                style={{ padding: '0.4rem' }}
                                onClick={() => setRefundingId(null)}
                              >
                                <XCircle size={16} />
                              </button>
                            </div>
                          ) : (
                            <button
                              className="btn btn-danger"
                              disabled={!eligible || loading}
                              onClick={() => {
                                setRefundingId(player._id);
                                setRefundReason('Rain Refund Rule applied (played 2 games or less)');
                              }}
                            >
                              <RefreshCcw size={14} />
                              <span>Process Refund</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default Refunds;
