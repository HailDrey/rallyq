import React, { useState, useEffect, useRef } from 'react';
import { 
  Play, 
  CheckCircle, 
  Trash2, 
  ArrowUp, 
  ArrowDown, 
  Clock, 
  UserCheck, 
  PlusCircle, 
  AlertCircle 
} from 'lucide-react';
import io from 'socket.io-client';

// Timer Component for active court matches
const MatchTimer = ({ startTime }) => {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const calculateSeconds = () => {
      const start = new Date(startTime).getTime();
      const now = new Date().getTime();
      setSeconds(Math.max(0, Math.floor((now - start) / 1000)));
    };

    calculateSeconds();
    const interval = setInterval(calculateSeconds, 1000);
    return () => clearInterval(interval);
  }, [startTime]);

  const formatTime = (totalSeconds) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="court-timer">
      <Clock size={14} />
      <span>Elapsed: {formatTime(seconds)}</span>
    </div>
  );
};

const Dashboard = ({ apiUrl, token }) => {
  const [courts, setCourts] = useState([]);
  const [queue, setQueue] = useState([]);
  const [summary, setSummary] = useState({
    waitingPlayers: 0,
    playingPlayers: 0,
    activeCourts: 0,
    netRevenue: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Modals state
  const [showFinishModal, setShowFinishModal] = useState(false);
  const [selectedCourtForFinish, setSelectedCourtForFinish] = useState(null);
  const [rotateAction, setRotateAction] = useState('requeue_individual');

  const [showManualAssignModal, setShowManualAssignModal] = useState(false);
  const [selectedCourtForAssign, setSelectedCourtForAssign] = useState(null);
  const [selectedPlayerIds, setSelectedPlayerIds] = useState([]);

  const socketRef = useRef(null);

  const fetchDashboardData = async () => {
    try {
      const headers = { Authorization: `Bearer ${token}` };
      
      const [courtsRes, queueRes, summaryRes] = await Promise.all([
        fetch(`${apiUrl}/api/courts`, { headers }),
        fetch(`${apiUrl}/api/queue`, { headers }),
        fetch(`${apiUrl}/api/reports/dashboard-summary`, { headers }),
      ]);

      if (!courtsRes.ok || !queueRes.ok || !summaryRes.ok) {
        throw new Error('Failed to fetch dashboard data');
      }

      const courtsData = await courtsRes.json();
      const queueData = await queueRes.json();
      const summaryData = await summaryRes.json();

      setCourts(courtsData);
      setQueue(queueData);
      setSummary(summaryData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();

    // Set up Socket.io connection for real-time updates
    socketRef.current = io(apiUrl);

    socketRef.current.on('connect', () => {
      console.log('Connected to Socket.IO Server');
    });

    // Listen to update events
    socketRef.current.on('queueUpdated', fetchDashboardData);
    socketRef.current.on('courtsUpdated', fetchDashboardData);
    socketRef.current.on('transactionsUpdated', fetchDashboardData);

    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
      }
    };
  }, [apiUrl]);

  // Handle Auto Assign (top 4 from queue)
  const handleAutoAssign = async (courtId) => {
    setError('');
    try {
      const response = await fetch(`${apiUrl}/api/queue/assign`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ courtId }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || 'Assignment failed');
      }
      fetchDashboardData();
    } catch (err) {
      setError(err.message);
    }
  };

  // Handle Manual Assignment Submission
  const handleManualAssignSubmit = async () => {
    if (selectedPlayerIds.length !== 4) {
      alert('Please select exactly 4 players');
      return;
    }

    setError('');
    try {
      const response = await fetch(`${apiUrl}/api/queue/assign`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          courtId: selectedCourtForAssign,
          playerIds: selectedPlayerIds,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || 'Assignment failed');
      }

      setShowManualAssignModal(false);
      setSelectedPlayerIds([]);
      fetchDashboardData();
    } catch (err) {
      setError(err.message);
    }
  };

  // Open Finish Match Modal
  const openFinishMatchModal = (court) => {
    setSelectedCourtForFinish(court);
    setShowFinishModal(true);
  };

  // Confirm Finish Match
  const handleFinishMatchConfirm = async () => {
    if (!selectedCourtForFinish) return;

    setError('');
    try {
      const response = await fetch(`${apiUrl}/api/queue/finish`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          courtId: selectedCourtForFinish._id,
          rotateAction: rotateAction,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || 'Failed to complete match');
      }

      setShowFinishModal(false);
      setSelectedCourtForFinish(null);
      fetchDashboardData();
    } catch (err) {
      setError(err.message);
    }
  };

  // Move player up/down in queue
  const handleMoveQueue = async (index, direction) => {
    const newQueue = [...queue];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;

    if (targetIndex < 0 || targetIndex >= newQueue.length) return;

    // Swap local elements
    const temp = newQueue[index];
    newQueue[index] = newQueue[targetIndex];
    newQueue[targetIndex] = temp;

    // Save state locally first for instant visual feedback
    setQueue(newQueue);

    // Call API to persist new ordering
    try {
      const orderedEntryIds = newQueue.map(item => item._id);
      await fetch(`${apiUrl}/api/queue/reorder`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ orderedEntryIds }),
      });
    } catch (err) {
      console.error('Queue reorder sync failed', err);
      fetchDashboardData(); // Refetch if API fails
    }
  };

  // Remove player from queue
  const handleRemoveFromQueue = async (entryId) => {
    if (!window.confirm('Are you sure you want to remove this player from the queue?')) return;

    setError('');
    try {
      const response = await fetch(`${apiUrl}/api/queue/${entryId}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.message || 'Failed to remove player');
      }
      fetchDashboardData();
    } catch (err) {
      setError(err.message);
    }
  };

  const togglePlayerSelection = (playerId) => {
    if (selectedPlayerIds.includes(playerId)) {
      setSelectedPlayerIds(selectedPlayerIds.filter(id => id !== playerId));
    } else {
      if (selectedPlayerIds.length >= 4) {
        alert('You can only select up to 4 players');
        return;
      }
      setSelectedPlayerIds([...selectedPlayerIds, playerId]);
    }
  };

  if (loading) {
    return <div style={{ color: 'var(--text-secondary)', padding: '2rem' }}>Loading dashboard details...</div>;
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Live Venue Dashboard</h1>
          <p className="page-subtitle">Real-time status of courts, queue rotations, and revenue metrics.</p>
        </div>
      </div>

      {error && (
        <div className="alert alert-danger" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {/* Metrics Stats Banner */}
      <div className="stats-grid">
        <div className="card stat-card">
          <div className="stat-icon">
            <Clock size={28} />
          </div>
          <div className="stat-info">
            <span className="stat-label">Players Waiting</span>
            <span className="stat-value">{summary.waitingPlayers}</span>
          </div>
        </div>

        <div className="card stat-card">
          <div className="stat-icon secondary">
            <UserCheck size={28} />
          </div>
          <div className="stat-info">
            <span className="stat-label">Players Playing</span>
            <span className="stat-value">{summary.playingPlayers}</span>
          </div>
        </div>

        <div className="card stat-card">
          <div className="stat-icon">
            <Play size={28} />
          </div>
          <div className="stat-info">
            <span className="stat-label">Active Courts</span>
            <span className="stat-value">{summary.activeCourts} / {summary.totalCourts}</span>
          </div>
        </div>

        <div className="card stat-card">
          <div className="stat-icon secondary" style={{ color: 'var(--success)' }}>
            <span style={{ fontSize: '1.5rem', fontWeight: 800 }}>₱</span>
          </div>
          <div className="stat-info">
            <span className="stat-label">Daily Net Sales</span>
            <span className="stat-value">₱{summary.netRevenue}</span>
          </div>
        </div>
      </div>

      <div className="dashboard-grid">
        {/* Courts Grid Section */}
        <div>
          <h2 className="section-title">
            <Play size={20} />
            <span>Courts Status</span>
          </h2>
          {courts.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-secondary)' }}>
              No courts configured yet. Go to Court Setup to register courts!
            </div>
          ) : (
            <div className="courts-grid">
              {courts.map((court) => {
                const isOccupied = court.currentPlayers && court.currentPlayers.length > 0;
                const isMaintenance = court.status === 'maintenance';

                return (
                  <div key={court._id} className={`card court-card ${isMaintenance ? 'maintenance' : ''}`}>
                    <div className="court-header">
                      <div>
                        <div className="court-num">Court {court.courtNumber}</div>
                        <div className="court-name">{court.name}</div>
                      </div>
                      <span className={`court-badge ${isMaintenance ? 'badge-maintenance' : isOccupied ? 'badge-busy' : 'badge-active'}`}>
                        {isMaintenance ? 'Maint.' : isOccupied ? 'Occupied' : 'Vacant'}
                      </span>
                    </div>

                    <div className="court-players">
                      {isOccupied ? (
                        court.currentPlayers.map((player) => (
                          <div key={player._id} className="player-row">
                            <span className="player-name">{player.name}</span>
                            <span className="player-ticket">{player.ticketNumber}</span>
                          </div>
                        ))
                      ) : (
                        <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem', textAlign: 'center', padding: '1rem' }}>
                          {isMaintenance ? 'Unavailable' : 'Vacant - Ready for play'}
                        </div>
                      )}
                    </div>

                    {isOccupied && court.currentMatchId && (
                      <MatchTimer startTime={court.updatedAt} />
                    )}

                    {!isMaintenance && (
                      <div className="court-actions">
                        {isOccupied ? (
                          <button 
                            className="btn btn-danger" 
                            style={{ flex: 1 }}
                            onClick={() => openFinishMatchModal(court)}
                          >
                            <CheckCircle size={16} />
                            <span>Finish Match</span>
                          </button>
                        ) : (
                          <>
                            <button 
                              className="btn btn-primary" 
                              style={{ flex: 1 }}
                              disabled={queue.length < 4}
                              onClick={() => handleAutoAssign(court._id)}
                              title={queue.length < 4 ? "Need 4 players in queue" : "Assign next 4 players"}
                            >
                              <Play size={16} />
                              <span>Auto-Assign</span>
                            </button>
                            <button
                              className="btn btn-secondary btn-icon"
                              disabled={queue.length < 4}
                              onClick={() => {
                                setSelectedCourtForAssign(court._id);
                                setShowManualAssignModal(true);
                              }}
                              title="Manually choose 4 players to play next"
                            >
                              <PlusCircle size={16} />
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Live Queue Section */}
        <div>
          <h2 className="section-title">
            <Clock size={20} />
            <span>Fair Waiting Queue</span>
          </h2>
          <div className="card">
            {queue.length === 0 ? (
              <div style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '2rem' }}>
                Queue is empty. Players paid in POS will appear here automatically.
              </div>
            ) : (
              <div className="queue-container">
                {queue.map((item, index) => (
                  <div key={item._id} className="queue-item">
                    <div className="queue-player-info">
                      <div className="queue-badge">{index + 1}</div>
                      <div className="queue-details">
                        <span className="queue-player-name">{item.player.name}</span>
                        <span className="queue-player-ticket">
                          {item.player.ticketNumber}
                          {item.groupId && <span className="group-indicator">Group</span>}
                        </span>
                      </div>
                    </div>

                    <div className="queue-item-actions">
                      <button
                        className="btn btn-secondary btn-icon"
                        disabled={index === 0}
                        onClick={() => handleMoveQueue(index, 'up')}
                      >
                        <ArrowUp size={14} />
                      </button>
                      <button
                        className="btn btn-secondary btn-icon"
                        disabled={index === queue.length - 1}
                        onClick={() => handleMoveQueue(index, 'down')}
                      >
                        <ArrowDown size={14} />
                      </button>
                      <button
                        className="btn btn-danger btn-icon"
                        style={{ marginLeft: '0.25rem' }}
                        onClick={() => handleRemoveFromQueue(item._id)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 1. Finish Match Rotation Modal */}
      {showFinishModal && selectedCourtForFinish && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">Finish Court {selectedCourtForFinish.courtNumber} Match</div>
            <div className="modal-body">
              <p style={{ marginBottom: '1rem' }}>Select the rotation outcome for the active 4 players:</p>
              
              <div className="form-group">
                <label className="form-label">Rotation Option</label>
                <select 
                  className="form-control select-control"
                  value={rotateAction}
                  onChange={(e) => setRotateAction(e.target.value)}
                >
                  <option value="requeue_individual">Requeue Individually (back of the queue)</option>
                  <option value="requeue_group">Requeue as Group (stays together in rotation)</option>
                  <option value="replay">Play Again (instantly replay on this court)</option>
                  <option value="exit">Exit / Checkout (play session ends)</option>
                </select>
              </div>

              <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', borderTop: '1px solid var(--border-color)', paddingTop: '1rem', marginTop: '1.5rem' }}>
                <strong>Note:</strong> Replaying or re-queuing increments each player's games counter (used for determining rain refund eligibility).
              </div>
            </div>
            
            <div className="modal-actions">
              <button className="btn btn-secondary" onClick={() => setShowFinishModal(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleFinishMatchConfirm}>Submit Rotation</button>
            </div>
          </div>
        </div>
      )}

      {/* 2. Manual Assignment Modal */}
      {showManualAssignModal && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '600px' }}>
            <div className="modal-header">Manual Court Assignment</div>
            <div className="modal-body">
              <p style={{ marginBottom: '1rem' }}>Select exactly 4 players from the waiting queue to assign next:</p>

              <div className="queue-container" style={{ maxHeight: '300px', border: '1px solid var(--border-color)', padding: '0.5rem', borderRadius: 'var(--radius-md)' }}>
                {queue.map((item) => {
                  const isSelected = selectedPlayerIds.includes(item.player._id);
                  return (
                    <div 
                      key={item._id} 
                      className={`queue-item`}
                      style={{ 
                        cursor: 'pointer', 
                        borderColor: isSelected ? 'var(--primary)' : 'var(--border-color)',
                        backgroundColor: isSelected ? 'rgba(158, 240, 26, 0.05)' : ''
                      }}
                      onClick={() => togglePlayerSelection(item.player._id)}
                    >
                      <div className="queue-player-info">
                        <input 
                          type="checkbox" 
                          checked={isSelected}
                          onChange={() => {}} // toggled by outer click
                          style={{ marginRight: '0.5rem', accentColor: 'var(--primary)' }}
                        />
                        <div className="queue-details">
                          <span className="queue-player-name">{item.player.name}</span>
                          <span className="queue-player-ticket">{item.player.ticketNumber}</span>
                        </div>
                      </div>
                      {item.groupId && <span className="group-indicator">Group</span>}
                    </div>
                  );
                })}
              </div>

              <div style={{ marginTop: '1rem', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                Selected: <strong>{selectedPlayerIds.length} / 4</strong> players
              </div>
            </div>

            <div className="modal-actions">
              <button 
                className="btn btn-secondary" 
                onClick={() => {
                  setShowManualAssignModal(false);
                  setSelectedPlayerIds([]);
                }}
              >
                Cancel
              </button>
              <button 
                className="btn btn-primary" 
                disabled={selectedPlayerIds.length !== 4}
                onClick={handleManualAssignSubmit}
              >
                Assign Selected
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
