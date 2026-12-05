import { useEffect, useState } from 'react';
import axios from '../api/axios';
import { X, Tag, AlertCircle, Loader2, Sparkles, CalendarClock, Building2 } from 'lucide-react';

// Màu badge theo từng loại nhãn — khớp tinh thần với ảnh mẫu (Nổi bật/Mới/Hot/Giới hạn)
const BADGE_STYLE = {
  'Nổi bật': { bg: 'rgba(62,107,214,0.14)', fg: '#3E6BD6' },
  'Mới': { bg: 'rgba(47,111,82,0.16)', fg: '#2F6F52' },
  'Hot': { bg: 'rgba(168,70,46,0.14)', fg: '#A8462E' },
  'Giới hạn': { bg: 'rgba(149,117,60,0.18)', fg: '#7A5F2F' },
};

function getBadgeStyle(badge) {
  return BADGE_STYLE[badge] || { bg: 'rgba(90,100,120,0.12)', fg: '#5B6678' };
}

function formatDate(d) {
  if (!d) return '';
  return new Date(d).toLocaleDateString('vi-VN');
}

/**
 * Modal hiển thị danh sách ưu đãi/quảng cáo liên quan đến 1 card cụ thể
 * trên Dashboard (danh mục, ưu đãi cho bạn, hoặc sản phẩm & dịch vụ).
 *
 * Cách dùng ở Dashboard.jsx:
 *   const [promo, setPromo] = useState(null); // { key, title } | null
 *   <div onClick={() => setPromo({ key: 'du-lich', title: 'Du lịch' })}>...</div>
 *   <PromotionModal
 *     open={!!promo}
 *     cardKey={promo?.key}
 *     cardTitle={promo?.title}
 *     onClose={() => setPromo(null)}
 *   />
 */
export default function PromotionModal({ open, cardKey, cardTitle, onClose }) {
  const [promotions, setPromotions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !cardKey) return;

    let cancelled = false;

    const fetchPromotions = async () => {
      setLoading(true);
      setError('');
      setPromotions([]);
      try {
        const res = await axios.get(`/promotions/${cardKey}`);
        if (!cancelled) setPromotions(res.data.promotions || []);
      } catch (err) {
        if (!cancelled) setError(err.response?.data?.msg || 'Không tải được ưu đãi liên quan');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchPromotions();
    return () => { cancelled = true; };
  }, [open, cardKey]);

  if (!open) return null;

  return (
    <>
      <style>{`
        .pm-overlay {
          position: fixed; inset: 0; background: rgba(10,22,40,0.68); backdrop-filter: blur(6px);
          display: flex; align-items: center; justify-content: center; z-index: 800; padding: 20px;
          animation: pm-fade-in 0.15s ease;
        }
        @keyframes pm-fade-in { from { opacity: 0; } to { opacity: 1; } }

        .pm-modal {
          width: 100%; max-width: 460px; max-height: 82vh; display: flex; flex-direction: column;
          background: #FFFFFF; border-radius: 22px; box-shadow: 0 30px 70px rgba(0,0,0,0.4);
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
          animation: pm-scale-in 0.2s cubic-bezier(.34,1.56,.64,1);
        }
        @keyframes pm-scale-in { from { transform: scale(0.94); opacity: 0; } to { transform: scale(1); opacity: 1; } }

        .pm-head {
          display: flex; align-items: center; justify-content: space-between;
          padding: 20px 22px 16px; border-bottom: 1px solid #E2E6EC; flex-shrink: 0;
        }
        .pm-head-title-wrap { display: flex; align-items: center; gap: 10px; min-width: 0; }
        .pm-head-icon {
          width: 36px; height: 36px; border-radius: 11px; background: #EAF0FC; color: #3E6BD6;
          display: flex; align-items: center; justify-content: center; flex-shrink: 0;
        }
        .pm-head-title {
          font-family: 'Source Serif 4', serif; font-size: 17px; font-weight: 600; color: #16233D;
          overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
        }
        .pm-head-sub { font-size: 11.5px; color: #8A93A3; margin-top: 1px; }
        .pm-close-btn {
          width: 32px; height: 32px; border-radius: 10px; border: 1px solid #E2E6EC; background: #F6F7FA;
          color: #5B6678; display: flex; align-items: center; justify-content: center; cursor: pointer;
          flex-shrink: 0; transition: all 0.15s;
        }
        .pm-close-btn:hover { background: #EAECF1; color: #16233D; }

        .pm-body { padding: 16px 22px 22px; overflow-y: auto; }
        .pm-body::-webkit-scrollbar { width: 5px; }
        .pm-body::-webkit-scrollbar-thumb { background: #D6DAE2; border-radius: 3px; }

        .pm-state { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; padding: 48px 10px; color: #8A93A3; text-align: center; font-size: 13px; }
        .pm-spin { animation: pm-spin-anim 0.9s linear infinite; }
        @keyframes pm-spin-anim { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }

        .pm-error {
          background: #FBECE8; border: 1px solid rgba(168,70,46,0.25); border-radius: 14px; padding: 13px 15px;
          display: flex; align-items: flex-start; gap: 9px; font-size: 13px; color: #A8462E; font-weight: 600;
        }

        .pm-item {
          border: 1px solid #E2E6EC; border-radius: 16px; padding: 15px 16px; margin-bottom: 12px;
          background: #FBFCFD; transition: border-color 0.15s; overflow: hidden;
        }
        .pm-item:last-child { margin-bottom: 0; }
        .pm-item-image {
          width: calc(100% + 32px); margin: -15px -16px 12px; display: block;
          height: 140px; object-fit: cover; background: #EEF1F6;
        }
        .pm-item-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; margin-bottom: 6px; }
        .pm-item-title { font-size: 14px; font-weight: 700; color: #16233D; line-height: 1.4; }
        .pm-badge { font-size: 10px; font-weight: 700; padding: 3px 9px; border-radius: 999px; white-space: nowrap; flex-shrink: 0; }
        .pm-discount {
          font-family: 'Source Serif 4', serif; font-size: 18px; font-weight: 700; color: #2F6F52; margin: 4px 0 8px;
        }
        .pm-desc { font-size: 12.5px; color: #5B6678; line-height: 1.55; margin-bottom: 8px; }
        .pm-meta-row { display: flex; flex-wrap: wrap; gap: 10px 16px; font-size: 11px; color: #8A93A3; margin-bottom: 6px; }
        .pm-meta-item { display: flex; align-items: center; gap: 5px; }
        .pm-terms { font-size: 11px; color: #8A93A3; line-height: 1.5; padding-top: 8px; border-top: 1px dashed #E2E6EC; }
      `}</style>

      <div className="pm-overlay" onClick={onClose}>
        <div className="pm-modal" onClick={(e) => e.stopPropagation()}>
          <div className="pm-head">
            <div className="pm-head-title-wrap">
              <div className="pm-head-icon"><Tag size={16} /></div>
              <div style={{ minWidth: 0 }}>
                <div className="pm-head-title">{cardTitle || 'Ưu đãi liên quan'}</div>
                <div className="pm-head-sub">
                  {loading ? 'Đang tải...' : `${promotions.length} ưu đãi liên quan`}
                </div>
              </div>
            </div>
            <button className="pm-close-btn" onClick={onClose} aria-label="Đóng">
              <X size={16} />
            </button>
          </div>

          <div className="pm-body">
            {loading && (
              <div className="pm-state">
                <Loader2 size={22} className="pm-spin" />
                Đang tải ưu đãi liên quan...
              </div>
            )}

            {!loading && error && (
              <div className="pm-error">
                <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '1px' }} />
                {error}
              </div>
            )}

            {!loading && !error && promotions.length === 0 && (
              <div className="pm-state">
                <Sparkles size={26} />
                Chưa có ưu đãi nào cho mục này. Hãy quay lại sau nhé!
              </div>
            )}

            {!loading && !error && promotions.map((p) => {
              const badgeStyle = getBadgeStyle(p.badge);
              return (
                <div key={p._id} className="pm-item">
                  {p.imageUrl && (
                    <img
                      src={p.imageUrl}
                      alt={p.title}
                      className="pm-item-image"
                      loading="lazy"
                      onError={(e) => { e.currentTarget.style.display = 'none'; }}
                    />
                  )}
                  <div className="pm-item-top">
                    <div className="pm-item-title">{p.title}</div>
                    {p.badge && (
                      <span className="pm-badge" style={{ background: badgeStyle.bg, color: badgeStyle.fg }}>
                        {p.badge}
                      </span>
                    )}
                  </div>

                  {p.discountText && <div className="pm-discount">{p.discountText}</div>}
                  {p.description && <div className="pm-desc">{p.description}</div>}

                  {(p.partner || p.validUntil) && (
                    <div className="pm-meta-row">
                      {p.partner && (
                        <div className="pm-meta-item"><Building2 size={12} /> {p.partner}</div>
                      )}
                      {p.validUntil && (
                        <div className="pm-meta-item"><CalendarClock size={12} /> HSD: {formatDate(p.validUntil)}</div>
                      )}
                    </div>
                  )}

                  {p.terms && <div className="pm-terms">* {p.terms}</div>}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </>
  );
}