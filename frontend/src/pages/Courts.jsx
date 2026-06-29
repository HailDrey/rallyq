import React, { useState, useEffect } from 'react';
import { 
  PlusCircle, 
  Trash2, 
  ToggleLeft, 
  ToggleRight, 
  Settings, 
  AlertTriangle,
  Play,
  Hammer
} from 'lucide-react';

const Courts = ({ apiUrl, token }) => {
  const [courts, setCourts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Form states
  const [courtNumber, setCourtNumber] = useState('');
  const [courtName, setCourtName] = useState('');
  const [formLoading, setFormLoading] = useState(false);

  const fetchCourts = async () => {
    try {
      const response = await fetch(`${apiUrl}/api/courts`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) {
        throw new Error('Failed to fetch courts list');
      }
      const data = await response.json();
      setCourts(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCourts();
  }, [apiUrl]);

  const handleAddCourt = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!courtNumber || !courtName) {
      setError('Please fill in all fields');
      return;
    }

    setFormLoading(true);
    try {
      const response = await fetch(`${apiUrl}/api/courts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          courtNumber: parseInt(courtNumber),
          name: courtName,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Failed to add court');
      }

      setSuccess(`Court ${data.courtNumber} ("${data.name}") created successfully!`);
      setCourtNumber('');
      setCourtName('');
      fetchCourts();
    } catch (err) {
      setError(err.message);
    } finally {
      setFormLoading(false);
    }
  };

  const handleToggleStatus = async (courtId, currentStatus, currentPlayersCount) => {
    setError('');
    setSuccess('');

    if (currentStatus === 'active' && currentPlayersCount > 0) {
      setError('Cannot place court under maintenance while players are actively playing');
      return;
    }

    const nextStatus = currentStatus === 'active' ? 'maintenance' : 'active';

    try {
      const response = await fetch(`${apiUrl}/api/courts/${courtId}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: nextStatus }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.message || 'Status update failed');
      }

      setSuccess(`Court status updated to ${nextStatus}`);
      fetchCourts();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteCourt = async (courtId, currentPlayersCount) => {
    if (currentPlayersCount > 0) {
      setError('Cannot delete court while players are actively playing');
      return;
    }

    if (!window.confirm('Are you sure you want to delete this court?')) return;

    setError('');
    setSuccess('');
    try {
      const response = await fetch(`${apiUrl}/api/courts/${courtId}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.message || 'Deletion failed');
      }

      setSuccess('Court deleted successfully');
      fetchCourts();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Court Configuration</h1>
          <p className="page-subtitle">Register new courts dynamically and toggle active vs. maintenance status.</p>
        </div>
      </div>

      {error && (
        <div className="alert alert-danger" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <AlertTriangle size={18} />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="alert alert-success" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <PlusCircle size={18} style={{ color: 'var(--success)' }} />
          <span>{success}</span>
        </div>
      )}

      <div className="pos-layout">
        {/* Add Court Card */}
        <div>
          <div className="card">
            <h2 className="section-title">
              <PlusCircle size={20} />
              <span>Add Court</span>
            </h2>

            <form onSubmit={handleAddCourt}>
              <div className="form-group">
                <label className="form-label">Court Number</label>
                <input
                  type="number"
                  className="form-control"
                  placeholder="e.g. 5"
                  value={courtNumber}
                  onChange={(e) => setCourtNumber(e.target.value)}
                  min="1"
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Court Name / Label</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="e.g. Center Court, Court A"
                  value={courtName}
                  onChange={(e) => setCourtName(e.target.value)}
                  required
                />
              </div>

              <button
                type="submit"
                className="btn btn-primary"
                style={{ width: '100%', height: '48px', marginTop: '1rem' }}
                disabled={formLoading}
              >
                {formLoading ? 'Adding...' : 'Add Court'}
              </button>
            </form>
          </div>
        </div>

        {/* Courts List Card */}
        <div>
          <div className="card">
            <h2 className="section-title">
              <Settings size={20} />
              <span>Registered Courts</span>
            </h2>

            {loading ? (
              <div style={{ color: 'var(--text-secondary)', padding: '2rem', textAlign: 'center' }}>Loading courts...</div>
            ) : courts.length === 0 ? (
              <div style={{ color: 'var(--text-muted)', padding: '2rem', textAlign: 'center' }}>No courts configured yet. Add courts on the left!</div>
            ) : (
              <div className="table-responsive">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Court</th>
                      <th>Name</th>
                      <th>Playing</th>
                      <th>Status</th>
                      <th style={{ textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {courts.map((court) => {
                      const playersCount = court.currentPlayers?.length || 0;
                      return (
                        <tr key={court._id}>
                          <td style={{ fontWeight: 'bold', fontSize: '1.1rem' }}>#{court.courtNumber}</td>
                          <td style={{ fontWeight: 600 }}>{court.name}</td>
                          <td>
                            {playersCount > 0 ? (
                              <span style={{ color: 'var(--warning)', fontWeight: 600 }}>{playersCount} Active</span>
                            ) : (
                              <span style={{ color: 'var(--text-muted)' }}>Vacant</span>
                            )}
                          </td>
                          <td>
                            <span className={`table-badge ${court.status === 'active' ? 'completed' : 'refunded'}`}>
                              {court.status === 'active' ? 'Active' : 'Maintenance'}
                            </span>
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                              <button
                                className={`btn btn-icon ${court.status === 'active' ? 'btn-danger' : 'btn-primary'}`}
                                onClick={() => handleToggleStatus(court._id, court.status, playersCount)}
                                title={court.status === 'active' ? 'Set to Maintenance' : 'Activate Court'}
                              >
                                {court.status === 'active' ? <Hammer size={16} /> : <Play size={16} />}
                              </button>
                              <button
                                className="btn btn-danger btn-icon"
                                onClick={() => handleDeleteCourt(court._id, playersCount)}
                                title="Delete Court"
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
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

export default Courts;
