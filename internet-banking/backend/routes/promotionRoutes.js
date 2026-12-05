const express = require('express');
const router = express.Router();

const auth = require('../middleware/auth');
const Promotion = require('../models/Promotion');


// ==============================
// LẤY DANH SÁCH ƯU ĐÃI THEO 1 CARD CỤ THỂ
// ==============================
// FE gọi: GET /promotions/:cardKey  (ví dụ /promotions/du-lich)
// Trả về toàn bộ ưu đãi đang active gắn với card đó — dùng để đổ vào modal
// khi người dùng bấm vào 1 thẻ trên Dashboard.
router.get('/:cardKey', auth, async (req, res) => {
  try {
    const { cardKey } = req.params;

    const promotions = await Promotion
      .find({ cardKey, isActive: true })
      .sort({ createdAt: -1 });

    res.json({
      cardKey,
      count: promotions.length,
      promotions
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({
      msg: 'Lỗi lấy danh sách ưu đãi'
    });
  }
});

module.exports = router;