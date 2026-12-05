import { useEffect, useState } from 'react';
import axios from '../api/axios';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft, TrendingUp, TrendingDown, Wallet, PieChart,
  BarChart3, AlertCircle, Loader2, Users,
} from 'lucide-react';

// Bảng màu dùng chung cho các slice của biểu đồ donut "top người nhận"
const DONUT_COLORS = ['#3E6BD6', '#95753C', '#2F6F52', '#A8462E', '#6E93E8'];

// Rút gọn số tiền lớn cho gọn trục biểu đồ: 1.250.000 -> "1.25Tr", 850.000 -> "850K"
function formatCompact(n) {
  if (n >= 1e9) return `${(n / 1e9).toFixed(n % 1e9 === 0 ? 0 : 1)} Tỷ`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(n % 1e6 === 0 ? 0 : 1)} Tr`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(0)} K`;
  return `${n}`;
}

function formatVND(n) {
  return `${Number(n || 0).toLocaleString('vi-VN')} ₫`;
}

// "2026-09" -> "T9/26"
function formatMonthLabel(key) {
  const [y, m] = key.split('-');
  return `T${Number(m)}/${y.slice(2)}`;
}

export default function Statistics() {
  const navigate = useNavigate();

  const [months, setMonths] = useState(6);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    const fetchStats = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await axios.get('/transaction/stats', { params: { months } });
        if (!cancelled) setData(res.data);
      } catch (err) {
        if (!cancelled) setError(err.response?.data?.msg || 'Không tải được dữ liệu thống kê');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchStats();
    return () => { cancelled = true; };
  }, [months]);

  const monthly = data?.monthly || [];
  const topRecipients = data?.topRecipients || [];
  const currentMonth = data?.currentMonth || { income: 0, expense: 0, net: 0 };

  // ── Tính toán cho biểu đồ cột (thu / chi theo tháng) ──
  const maxValue = Math.max(1, ...monthly.map((m) => Math.max(m.income, m.expense)));
  const chartTop = maxValue * 1.15; // chừa khoảng trống phía trên cột cao nhất
  const gridLines = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(chartTop * f));

  const CHART_W = 640;
  const CHART_H = 240;
  const PAD_LEFT = 46;
  const PAD_BOTTOM = 28;
  const PAD_TOP = 10;
  const plotW = CHART_W - PAD_LEFT - 12;
  const plotH = CHART_H - PAD_TOP - PAD_BOTTOM;
  const groupW = monthly.length ? plotW / monthly.length : plotW;
  const barW = Math.min(20, groupW * 0.32);

  const scaleY = (v) => plotH - (chartTop ? (v / chartTop) * plotH : 0);

  // ── Tính toán cho donut "top người nhận" ──
  const donutTotal = topRecipients.reduce((s, r) => s + r.total, 0);
  const R = 62;
  const CIRC = 2 * Math.PI * R;
  let cumulative = 0;
  const donutSegments = topRecipients.map((r, i) => {
    const frac = donutTotal ? r.total / donutTotal : 0;
    const seg = {
      ...r,
      color: DONUT_COLORS[i % DONUT_COLORS.length],
      pct: frac * 100,
      dash: `${frac * CIRC} ${CIRC - frac * CIRC}`,
      offset: -cumulative * CIRC,
    };
    cumulative += frac;
    return seg;
  });

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Source+Serif+4:opsz,wght@8..60,500;8..60,600;8..60,700&family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600&display=swap');

        *, *::before, *::after { box-sizing: border-box; }

        .st-root {
          --bg: #EEF1F6;
          --surface: #FFFFFF;
          --surface-strong: #F6F7FA;
          --line: #E2E6EC;
          --ink: #16233D;
          --ink-soft: #5B6678;
          --ink-faint: #8A93A3;
          --sapphire: #3E6BD6;
          --sapphire-light: #6E93E8;
          --gold: #95753C;
          --gold-deep: #7A5F2F;
          --success: #2F6F52;
          --danger: #A8462E;
          min-height: 100vh;
          background: radial-gradient(120% 60% at 10% -10%, rgba(62,107,214,0.07) 0%, transparent 55%),
                      radial-gradient(90% 60% at 100% 0%, rgba(149,117,60,0.09) 0%, transparent 45%),
                      var(--bg);
          color: var(--ink);
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
          padding: 36px 40px 60px;
        }

        .st-wrap { max-width: 1040px; margin: 0 auto; }

        .st-back-btn {
          display: inline-flex; align-items: center; gap: 8px;
          background: var(--surface); border: 1px solid var(--line);
          border-radius: 12px; color: var(--ink-soft); font-size: 12.5px; font-weight: 600;
          padding: 9px 15px; cursor: pointer; transition: all .2s;
          font-family: 'Inter', sans-serif; margin-bottom: 24px;
        }
        .st-back-btn:hover { color: var(--ink); border-color: #C9D0DC; }

        .st-header { display: flex; align-items: flex-end; justify-content: space-between; margin-bottom: 26px; flex-wrap: wrap; gap: 16px; }
        .st-title { font-family: 'Source Serif 4', serif; font-size: 28px; font-weight: 600; color: var(--ink); margin-bottom: 6px; }
        .st-sub { font-size: 13px; color: var(--ink-faint); }

        .st-range-tabs { display: flex; background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 4px; gap: 2px; }
        .st-range-tab {
          border: none; background: transparent; padding: 8px 14px; border-radius: 9px; font-size: 12.5px;
          font-weight: 700; color: var(--ink-faint); cursor: pointer; font-family: 'Inter', sans-serif; transition: all 0.15s;
        }
        .st-range-tab.active { background: var(--sapphire); color: #fff; }
        .st-range-tab:hover:not(.active) { background: var(--surface-strong); color: var(--ink); }

        .st-summary-row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; margin-bottom: 20px; }
        .st-summary-card {
          background: var(--surface); border: 1px solid var(--line); border-radius: 18px; padding: 18px 20px;
          display: flex; align-items: center; gap: 14px; box-shadow: 0 1px 3px rgba(22,35,61,0.04);
        }
        .st-summary-icon { width: 42px; height: 42px; border-radius: 12px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
        .st-summary-label { font-size: 11px; font-weight: 700; color: var(--ink-faint); letter-spacing: 0.02em; margin-bottom: 4px; }
        .st-summary-value { font-size: 19px; font-weight: 700; font-family: 'Source Serif 4', serif; color: var(--ink); }

        .st-card { background: var(--surface); border: 1px solid var(--line); border-radius: 22px; overflow: hidden; box-shadow: 0 1px 3px rgba(22,35,61,0.04); margin-bottom: 18px; }
        .st-card-head { padding: 16px 22px; border-bottom: 1px solid var(--line); display: flex; align-items: center; gap: 10px; background: var(--surface-strong); }
        .st-card-head-icon { width: 32px; height: 32px; border-radius: 10px; display: flex; align-items: center; justify-content: center; }
        .st-card-head-title { font-size: 12.5px; font-weight: 700; color: var(--ink-soft); letter-spacing: 0.03em; }
        .st-card-body { padding: 22px; }

        .st-two-col { display: grid; grid-template-columns: 1.4fr 1fr; gap: 18px; align-items: stretch; }

        .st-legend { display: flex; gap: 20px; margin-bottom: 14px; }
        .st-legend-item { display: flex; align-items: center; gap: 7px; font-size: 12px; font-weight: 600; color: var(--ink-soft); }
        .st-legend-dot { width: 10px; height: 10px; border-radius: 3px; }

        .st-empty { display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 40px 20px; text-align: center; color: var(--ink-faint); gap: 10px; }

        .st-recipient-row { display: flex; align-items: center; gap: 12px; padding: 10px 0; border-bottom: 1px solid var(--line); }
        .st-recipient-row:last-child { border-bottom: none; }
        .st-recipient-dot { width: 11px; height: 11px; border-radius: 3px; flex-shrink: 0; }
        .st-recipient-name { font-size: 13px; font-weight: 700; color: var(--ink); }
        .st-recipient-sub { font-size: 11px; color: var(--ink-faint); margin-top: 1px; }
        .st-recipient-amount { font-size: 13px; font-weight: 700; color: var(--danger); font-family: 'JetBrains Mono', monospace; white-space: nowrap; }

        .st-loading { display: flex; align-items: center; justify-content: center; gap: 10px; padding: 60px 0; color: var(--ink-faint); font-size: 13px; }
        .st-spin { animation: st-spin-anim 0.9s linear infinite; }
        @keyframes st-spin-anim { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }

        .st-error-msg {
          background: #FBECE8; border: 1px solid rgba(168,70,46,0.25); border-radius: 14px; padding: 14px 16px;
          display: flex; align-items: flex-start; gap: 10px; margin-bottom: 16px; font-size: 13.5px;
          color: var(--danger); font-weight: 600;
        }

        @media (max-width: 860px) {
          .st-root { padding: 24px 16px 48px; }
          .st-summary-row { grid-template-columns: 1fr; }
          .st-two-col { grid-template-columns: 1fr; }
        }
      `}</style>

      <div className="st-root">
        <div className="st-wrap">
          <button className="st-back-btn" onClick={() => navigate('/dashboard')}>
            <ArrowLeft size={14} /> Quay lại
          </button>

          <div className="st-header">
            <div>
              <div className="st-title">Thống kê chi tiêu</div>
              <div className="st-sub">Tổng quan dòng tiền vào / ra tài khoản của bạn</div>
            </div>

            <div className="st-range-tabs">
              {[3, 6, 12].map((m) => (
                <button
                  key={m}
                  className={`st-range-tab${months === m ? ' active' : ''}`}
                  onClick={() => setMonths(m)}
                >
                  {m} tháng
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="st-error-msg">
              <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
              {error}
            </div>
          )}

          {loading ? (
            <div className="st-loading">
              <Loader2 size={18} className="st-spin" /> Đang tải dữ liệu thống kê...
            </div>
          ) : (
            <>
              {/* SUMMARY CARDS */}
              <div className="st-summary-row">
                <div className="st-summary-card">
                  <div className="st-summary-icon" style={{ background: 'rgba(47,111,82,0.16)', color: 'var(--success)' }}>
                    <TrendingUp size={19} />
                  </div>
                  <div>
                    <div className="st-summary-label">TỔNG THU THÁNG NÀY</div>
                    <div className="st-summary-value" style={{ color: 'var(--success)' }}>{formatVND(currentMonth.income)}</div>
                  </div>
                </div>

                <div className="st-summary-card">
                  <div className="st-summary-icon" style={{ background: 'rgba(168,70,46,0.14)', color: 'var(--danger)' }}>
                    <TrendingDown size={19} />
                  </div>
                  <div>
                    <div className="st-summary-label">TỔNG CHI THÁNG NÀY</div>
                    <div className="st-summary-value" style={{ color: 'var(--danger)' }}>{formatVND(currentMonth.expense)}</div>
                  </div>
                </div>

                <div className="st-summary-card">
                  <div className="st-summary-icon" style={{ background: 'rgba(62,107,214,0.16)', color: 'var(--sapphire)' }}>
                    <Wallet size={19} />
                  </div>
                  <div>
                    <div className="st-summary-label">CHÊNH LỆCH THÁNG NÀY</div>
                    <div className="st-summary-value" style={{ color: currentMonth.net >= 0 ? 'var(--success)' : 'var(--danger)' }}>
                      {currentMonth.net >= 0 ? '+' : ''}{formatVND(currentMonth.net)}
                    </div>
                  </div>
                </div>
              </div>

              <div className="st-two-col">
                {/* BAR CHART */}
                <div className="st-card" style={{ marginBottom: 0 }}>
                  <div className="st-card-head">
                    <div className="st-card-head-icon" style={{ background: '#EAF0FC', color: 'var(--sapphire)' }}>
                      <BarChart3 size={15} />
                    </div>
                    <span className="st-card-head-title">Thu &amp; chi theo tháng</span>
                  </div>
                  <div className="st-card-body">
                    <div className="st-legend">
                      <div className="st-legend-item">
                        <div className="st-legend-dot" style={{ background: 'var(--sapphire)' }} /> Thu
                      </div>
                      <div className="st-legend-item">
                        <div className="st-legend-dot" style={{ background: 'var(--danger)' }} /> Chi
                      </div>
                    </div>

                    {monthly.every((m) => m.income === 0 && m.expense === 0) ? (
                      <div className="st-empty">
                        <PieChart size={28} />
                        Chưa có giao dịch nào trong khoảng thời gian này.
                      </div>
                    ) : (
                      <svg viewBox={`0 0 ${CHART_W} ${CHART_H}`} width="100%" height={CHART_H}>
                        <g transform={`translate(${PAD_LEFT}, ${PAD_TOP})`}>
                          {/* Lưới ngang + nhãn trục Y */}
                          {gridLines.map((g, i) => (
                            <g key={i}>
                              <line
                                x1={0} x2={plotW}
                                y1={scaleY(g)} y2={scaleY(g)}
                                stroke="#E2E6EC" strokeWidth="1"
                              />
                              <text x={-8} y={scaleY(g) + 3} textAnchor="end" fontSize="10" fill="#8A93A3" fontFamily="JetBrains Mono, monospace">
                                {formatCompact(g)}
                              </text>
                            </g>
                          ))}

                          {/* Các cột thu/chi theo từng tháng */}
                          {monthly.map((m, i) => {
                            const groupX = i * groupW;
                            const centerX = groupX + groupW / 2;
                            const incomeH = plotH - scaleY(m.income);
                            const expenseH = plotH - scaleY(m.expense);
                            return (
                              <g key={m.month}>
                                <rect
                                  x={centerX - barW - 3} y={scaleY(m.income)}
                                  width={barW} height={Math.max(incomeH, 0)}
                                  rx="3" fill="var(--sapphire)"
                                />
                                <rect
                                  x={centerX + 3} y={scaleY(m.expense)}
                                  width={barW} height={Math.max(expenseH, 0)}
                                  rx="3" fill="var(--danger)"
                                />
                                <text
                                  x={centerX} y={plotH + 18}
                                  textAnchor="middle" fontSize="10.5" fill="#5B6678" fontWeight="600"
                                  fontFamily="Inter, sans-serif"
                                >
                                  {formatMonthLabel(m.month)}
                                </text>
                              </g>
                            );
                          })}
                        </g>
                      </svg>
                    )}
                  </div>
                </div>

                {/* DONUT TOP RECIPIENTS */}
                <div className="st-card" style={{ marginBottom: 0 }}>
                  <div className="st-card-head">
                    <div className="st-card-head-icon" style={{ background: '#FAF6EC', color: 'var(--gold-deep)' }}>
                      <Users size={15} />
                    </div>
                    <span className="st-card-head-title">Top người nhận chuyển khoản</span>
                  </div>
                  <div className="st-card-body">
                    {topRecipients.length === 0 ? (
                      <div className="st-empty">
                        <Users size={28} />
                        Chưa có giao dịch chuyển tiền nào trong khoảng thời gian này.
                      </div>
                    ) : (
                      <>
                        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '18px' }}>
                          <svg width="150" height="150" viewBox="0 0 150 150">
                            <g transform="translate(75, 75) rotate(-90)">
                              <circle r={R} fill="none" stroke="#EEF1F6" strokeWidth="18" />
                              {donutSegments.map((s) => (
                                <circle
                                  key={s.account}
                                  r={R} fill="none" stroke={s.color} strokeWidth="18"
                                  strokeDasharray={s.dash}
                                  strokeDashoffset={s.offset}
                                  strokeLinecap="butt"
                                />
                              ))}
                            </g>
                            <text x="75" y="71" textAnchor="middle" fontSize="10" fill="#8A93A3" fontFamily="Inter, sans-serif" fontWeight="700">
                              TỔNG CHI
                            </text>
                            <text x="75" y="88" textAnchor="middle" fontSize="12" fill="#16233D" fontFamily="JetBrains Mono, monospace" fontWeight="700">
                              {formatCompact(donutTotal)}
                            </text>
                          </svg>
                        </div>

                        <div>
                          {donutSegments.map((s) => (
                            <div key={s.account} className="st-recipient-row">
                              <div className="st-recipient-dot" style={{ background: s.color }} />
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div className="st-recipient-name">{s.name || 'Người dùng'}</div>
                                <div className="st-recipient-sub">{s.account} · {s.count} giao dịch · {s.pct.toFixed(0)}%</div>
                              </div>
                              <div className="st-recipient-amount">{formatVND(s.total)}</div>
                            </div>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}