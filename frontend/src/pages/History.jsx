import { useEffect, useState } from 'react';
import axios from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';

import {
  ArrowDownLeft,
  ArrowUpRight,
  Wallet,
  TrendingUp,
  TrendingDown,
  Search,
  CreditCard,
  ArrowLeft,
  X,
} from 'lucide-react';

const normalizeAccount = (value) => String(value ?? '').trim();

// Lay phan so cuoi cung, bo qua ky tu '*' che so
// vd: "******2908" -> "2908" ; "1234562908" -> 4 so cuoi "2908"
const getAccountTail = (value, length = 4) => {
  const digitsOnly = String(value ?? '').replace(/[^0-9]/g, '');
  return digitsOnly.slice(-length);
};

// So khop 2 so tai khoan du 1 ben co the bi che (******2908) hay day du
const isSameAccount = (a, b) => {
  const normA = normalizeAccount(a);
  const normB = normalizeAccount(b);

  if (normA && normB && normA === normB) return true;

  const tailA = getAccountTail(normA);
  const tailB = getAccountTail(normB);

  return Boolean(tailA) && Boolean(tailB) && tailA === tailB;
};

export const getTransactionSignedAmount = (transaction, accountNumber) => {
  const amount = Number(transaction?.amount || 0);

  const isFromMe = isSameAccount(transaction?.fromAccount, accountNumber);
  const isToMe = isSameAccount(transaction?.toAccount, accountNumber);

  if (isFromMe) {
    return -amount;
  }

  if (isToMe) {
    return amount;
  }

  return 0;
};

export default function History() {

  const { user } = useAuth();
  const navigate = useNavigate();

  const [transactions, setTransactions] =
    useState([]);

  const [startDate, setStartDate] =
    useState('');

  const [endDate, setEndDate] =
    useState('');

  const [loading, setLoading] =
    useState(false);

  const [accountNumber, setAccountNumber] =
    useState(
      user?.accountNumber || ''
    );

  // =========================
  // LOAD ACCOUNT NUMBER
  // =========================
  useEffect(() => {

    if (!accountNumber) {

      axios
        .get('/user/profile')
        .then((r) => {

          setAccountNumber(
            r.data.accountNumber
          );

        })
        .catch(() => {});

    }

  }, [accountNumber]);

  // =========================
  // FETCH HISTORY
  // =========================
  const fetchHistory = async (
    sd = startDate,
    ed = endDate
  ) => {

    setLoading(true);

    try {

      const params = {};

      if (sd)
        params.startDate = sd;

      if (ed)
        params.endDate = ed;

      const res = await axios.get(
        '/transaction/history',
        {
          params,
        }
      );

      setTransactions(
        res.data || []
      );

    } catch {

      setTransactions([]);

    } finally {

      setLoading(false);

    }

  };

  // =========================
  // LOAD FIRST TIME
  // =========================
  useEffect(() => {

    fetchHistory();

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const acct =
    normalizeAccount(
      accountNumber ||
      user?.accountNumber ||
      ''
    );

  const totalSent = transactions
    .filter(
      (t) =>
        isSameAccount(t.fromAccount, acct)
    )
    .reduce(
      (sum, t) =>
        sum + Number(t.amount),
      0
    );

  const totalReceived =
    transactions
      .filter(
        (t) =>
          isSameAccount(t.toAccount, acct)
      )
      .reduce(
        (sum, t) =>
          sum + Number(t.amount),
        0
      );

  const getSignedAmountLabel = (tx) => {
    const signedAmount = getTransactionSignedAmount(tx, acct);
    return `${signedAmount >= 0 ? '+' : '-'}${Math.abs(Number(tx.amount || 0)).toLocaleString('vi-VN')} ₫`;
  };

  const netFlow = totalReceived - totalSent;
  const flowTotal = totalSent + totalReceived || 1;
  const receivedPct = Math.round((totalReceived / flowTotal) * 100);

  return (

    <div className="yh">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Source+Serif+4:opsz,wght@8..60,500;8..60,600;8..60,700&family=Inter:wght@400;500;600;700;800&display=swap');

        .yh {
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
          padding: 26px 24px 56px;
        }
        .yh-num { font-variant-numeric: tabular-nums; }
        .yh-serif { font-family: 'Source Serif 4', serif; }
        .yh-wrap { max-width: 1000px; margin: 0 auto; }

        /* header */
        .yh-header { display: flex; justify-content: space-between; align-items: center; gap: 16px; margin-bottom: 22px; flex-wrap: wrap; }
        .yh-header-left { display: flex; align-items: center; gap: 16px; }
        .yh-back {
          display: flex; align-items: center; gap: 8px; border: none; cursor: pointer;
          padding: 11px 18px; border-radius: 14px; font-weight: 700; font-size: 13px;
          color: #fff; background: linear-gradient(135deg, var(--sapphire), var(--sapphire-light));
          box-shadow: 0 8px 22px rgba(62,107,214,0.28);
        }
        .yh-eyebrow { color: var(--ink-faint); font-size: 11.5px; letter-spacing: 0.1em; text-transform: uppercase; font-weight: 700; margin: 0 0 6px; }
        .yh-title { margin: 0; font-family: 'Source Serif 4', serif; font-weight: 600; font-size: 28px; letter-spacing: -0.01em; color: var(--ink); }
        .yh-subtitle { margin: 6px 0 0; font-size: 13px; color: var(--ink-faint); }
        .yh-badge {
          width: 60px; height: 60px; border-radius: 18px; flex-shrink: 0;
          background: linear-gradient(135deg, var(--gold), var(--gold-deep));
          display: flex; align-items: center; justify-content: center; color: #fff;
          box-shadow: 0 10px 24px rgba(122,95,47,0.28);
        }

        /* stats */
        .yh-stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; margin-bottom: 18px; }
        .yh-stat-card { background: var(--surface); border: 1px solid var(--line); border-radius: 22px; padding: 20px; box-shadow: 0 1px 3px rgba(22,35,61,0.04); }
        .yh-stat-ic { width: 44px; height: 44px; border-radius: 14px; display: flex; align-items: center; justify-content: center; margin-bottom: 14px; }
        .yh-stat-label { margin: 0 0 6px; font-size: 12.5px; color: var(--ink-faint); font-weight: 600; }
        .yh-stat-val { margin: 0; font-size: 21px; font-weight: 700; font-family: 'Source Serif 4', serif; color: var(--ink); }

        /* flow insight strip */
        .yh-flow { background: var(--surface); border: 1px solid var(--line); border-radius: 22px; padding: 18px 22px; margin-bottom: 18px; box-shadow: 0 1px 3px rgba(22,35,61,0.04); }
        .yh-flow-top { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 10px; }
        .yh-flow-top h3 { margin: 0; font-size: 13.5px; font-weight: 700; color: var(--ink); }
        .yh-flow-top span { font-size: 12.5px; font-weight: 700; }
        .yh-flow-bar { height: 8px; border-radius: 999px; background: rgba(168,70,46,0.16); overflow: hidden; display: flex; }
        .yh-flow-fill { height: 100%; background: linear-gradient(90deg, var(--success), #4FA97C); border-radius: 999px 0 0 999px; transition: width 0.6s ease; }
        .yh-flow-labels { display: flex; justify-content: space-between; margin-top: 8px; font-size: 11px; color: var(--ink-faint); }

        /* filter */
        .yh-filter { background: var(--surface); border: 1px solid var(--line); border-radius: 22px; padding: 20px 22px; margin-bottom: 18px; box-shadow: 0 1px 3px rgba(22,35,61,0.04); }
        .yh-filter-grid { display: grid; grid-template-columns: 1fr 1fr auto auto; gap: 12px; align-items: center; }
        .yh-input {
          width: 100%; padding: 12px 14px; background: var(--surface-strong); border: 1px solid var(--line);
          border-radius: 14px; color: var(--ink); font-size: 13.5px; outline: none; font-family: 'Inter', sans-serif;
          transition: border-color 0.15s, background 0.15s;
        }
        .yh-input:focus { border-color: var(--sapphire); background: #fff; box-shadow: 0 0 0 3px rgba(62,107,214,0.12); }
        .yh-filter-btn {
          border: none; border-radius: 14px; padding: 0 20px; height: 46px; cursor: pointer; font-weight: 700;
          color: #fff; background: linear-gradient(135deg, var(--sapphire), var(--sapphire-light));
          display: flex; align-items: center; justify-content: center; box-shadow: 0 8px 20px rgba(62,107,214,0.26);
        }
        .yh-clear-btn {
          border: 1px solid var(--line); border-radius: 14px; padding: 0 16px; height: 46px; cursor: pointer;
          background: var(--surface-strong); color: var(--ink-soft); font-weight: 600; font-size: 13px;
          display: flex; align-items: center; gap: 6px;
        }

        /* list */
        .yh-list { background: var(--surface); border: 1px solid var(--line); border-radius: 24px; overflow: hidden; box-shadow: 0 1px 3px rgba(22,35,61,0.04); }
        .yh-empty { text-align: center; padding: 64px 20px; color: var(--ink-faint); font-size: 13.5px; }
        .yh-row { display: flex; justify-content: space-between; align-items: center; gap: 16px; padding: 18px 22px; border-bottom: 1px solid var(--line); }
        .yh-row:last-child { border-bottom: none; }
        .yh-row-left { display: flex; align-items: center; gap: 14px; min-width: 0; }
        .yh-row-ic { width: 46px; height: 46px; border-radius: 15px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
        .yh-row-title { margin: 0 0 4px; font-size: 14px; font-weight: 700; color: var(--ink); }
        .yh-row-line { margin: 2px 0; font-size: 12px; color: var(--ink-soft); }
        .yh-row-line strong { color: var(--ink); font-weight: 600; }
        .yh-row-time { margin: 4px 0 0; font-size: 11px; color: var(--ink-faint); }
        .yh-row-amt { font-family: 'Source Serif 4', serif; font-size: 18px; font-weight: 700; white-space: nowrap; }

        @media (max-width: 820px) {
          .yh-stats { grid-template-columns: 1fr; }
          .yh-filter-grid { grid-template-columns: 1fr 1fr; }
          .yh-filter-btn, .yh-clear-btn { grid-column: span 1; }
        }
      `}</style>

      <div className="yh-wrap">

        {/* HEADER */}
        <div className="yh-header">
          <div className="yh-header-left">
            <button className="yh-back" onClick={() => navigate('/dashboard')}>
              <ArrowLeft size={16} /> Trang chủ
            </button>
            <div>
              <p className="yh-eyebrow">YN Banking Premium</p>
              <h1 className="yh-title">Lịch sử giao dịch</h1>
              <p className="yh-subtitle">Theo dõi mọi khoản chuyển và nhận của bạn</p>
            </div>
          </div>
          <div className="yh-badge">
            <Wallet size={26} strokeWidth={2.2} />
          </div>
        </div>

        {/* STATS */}
        <div className="yh-stats">
          <div className="yh-stat-card">
            <div className="yh-stat-ic" style={{ background: '#EAF0FC', color: 'var(--sapphire)' }}>
              <CreditCard size={20} strokeWidth={2.2} />
            </div>
            <p className="yh-stat-label">Tổng giao dịch</p>
            <h2 className="yh-stat-val yh-num">{transactions.length}</h2>
          </div>
          <div className="yh-stat-card">
            <div className="yh-stat-ic" style={{ background: '#FBECE8', color: 'var(--danger)' }}>
              <TrendingDown size={20} strokeWidth={2.2} />
            </div>
            <p className="yh-stat-label">Đã chuyển</p>
            <h2 className="yh-stat-val yh-num" style={{ color: 'var(--danger)' }}>
              {totalSent.toLocaleString('vi-VN')} ₫
            </h2>
          </div>
          <div className="yh-stat-card">
            <div className="yh-stat-ic" style={{ background: '#EAF3EE', color: 'var(--success)' }}>
              <TrendingUp size={20} strokeWidth={2.2} />
            </div>
            <p className="yh-stat-label">Đã nhận</p>
            <h2 className="yh-stat-val yh-num" style={{ color: 'var(--success)' }}>
              {totalReceived.toLocaleString('vi-VN')} ₫
            </h2>
          </div>
        </div>

        {/* FLOW INSIGHT */}
        <div className="yh-flow">
          <div className="yh-flow-top">
            <h3>Cán cân dòng tiền</h3>
            <span style={{ color: netFlow >= 0 ? 'var(--success)' : 'var(--danger)' }}>
              {netFlow >= 0 ? '+' : '-'}{Math.abs(netFlow).toLocaleString('vi-VN')} ₫
            </span>
          </div>
          <div className="yh-flow-bar">
            <div className="yh-flow-fill" style={{ width: `${receivedPct}%` }} />
          </div>
          <div className="yh-flow-labels">
            <span>Nhận {receivedPct}%</span>
            <span>Chuyển {100 - receivedPct}%</span>
          </div>
        </div>

        {/* FILTER */}
        <div className="yh-filter">
          <div className="yh-filter-grid">
            <input
              type="date"
              className="yh-input"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
            <input
              type="date"
              className="yh-input"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
            <button className="yh-filter-btn" onClick={() => fetchHistory()}>
              <Search size={17} />
            </button>
            <button
              className="yh-clear-btn"
              onClick={() => {
                setStartDate('');
                setEndDate('');
                fetchHistory('', '');
              }}
            >
              <X size={14} /> Xóa
            </button>
          </div>
        </div>

        {/* LIST */}
        <div className="yh-list">
          {loading ? (
            <div className="yh-empty">Đang tải...</div>
          ) : transactions.length === 0 ? (
            <div className="yh-empty">Không có giao dịch</div>
          ) : (
            transactions.map((tx, i) => {
              const isSender = isSameAccount(tx.fromAccount, acct);
              return (
                <div className="yh-row" key={tx._id ?? i}>
                  <div className="yh-row-left">
                    <div
                      className="yh-row-ic"
                      style={{
                        background: isSender ? '#FBECE8' : '#EAF3EE',
                        color: isSender ? 'var(--danger)' : 'var(--success)',
                      }}
                    >
                      {isSender ? <ArrowUpRight size={21} /> : <ArrowDownLeft size={21} />}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <h3 className="yh-row-title">
                        {isSender ? 'Giao dịch chuyển tiền' : 'Giao dịch nhận tiền'}
                      </h3>
                      <p className="yh-row-line">
                        Người gửi: <strong>{tx.fromName}</strong> · STK <strong>{tx.fromAccount}</strong>
                      </p>
                      <p className="yh-row-line">
                        Người nhận: <strong>{tx.toName}</strong> · STK <strong>{tx.toAccount}</strong>
                      </p>
                      <p className="yh-row-line">
                        Nội dung: <strong>{tx.description || 'Không có nội dung'}</strong>
                      </p>
                      <p className="yh-row-time">
                        {new Date(tx.createdAt).toLocaleString('vi-VN')}
                      </p>
                    </div>
                  </div>

                  <div
                    className="yh-row-amt yh-num"
                    style={{ color: isSender ? 'var(--danger)' : 'var(--success)' }}
                  >
                    {getSignedAmountLabel(tx)}
                  </div>
                </div>
              );
            })
          )}
        </div>

      </div>
    </div>
  );
}