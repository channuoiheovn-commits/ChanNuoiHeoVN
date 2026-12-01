// ========================================================
// 🔠 CỠ CHỮ TRONG APP (bọc Text và TextInput của react-native)
// metro.config.js tự chuyển mọi `import ... from 'react-native'` trong code của app sang file này,
// nên KHÔNG cần sửa từng màn hình.
//
// 2 chế độ (chọn trong nút ⚙️ Cài đặt, lưu trên máy bằng CaiDatApp.js):
//   • Theo điện thoại: chữ to / nhỏ theo cài đặt của máy, nhưng tối đa GIOI_HAN_THEO_MAY lần
//   • Cỡ chữ của app (Nhỏ / Vừa / Lớn / Rất lớn): bỏ qua cài đặt của máy, nhân cỡ chữ theo hệ số đã chọn
// Chỗ nào tự đặt allowFontScaling={false} thì giữ nguyên cỡ chữ (không nhân).
//
// ⚠️ Viết kiểu require + getter "lười": chỉ lấy đúng thứ app dùng tới. KHÔNG dùng `export *`,
//    vì cách đó chạm vào MỌI module của react-native lúc khởi động -> lỗi "main has not been registered".
// ========================================================
const React = require('react');
const RN = require('react-native'); // metro.config.js để file này lấy react-native THẬT

const GIOI_HAN_THEO_MAY = 1.5;

// Cài đặt hiện tại (CaiDatApp.js ghi vào đây khi mở app / khi đổi cỡ chữ)
const layCaiDat = () => {
  const c = global.__pigvnCoChu;
  return c && typeof c.heSo === 'number' ? c : { theoMay: true, heSo: 1 };
};

// Nhân cỡ chữ (và khoảng cách dòng) theo hệ số của app
const nhanCoChu = (style, heSo) => {
  const phang = RN.StyleSheet.flatten(style) || {};
  if (!phang.fontSize && !phang.lineHeight) return style; // không ghi cỡ chữ: giữ nguyên (chữ lồng bên trong vẫn kế thừa chữ ngoài)
  const them = {};
  if (phang.fontSize) them.fontSize = phang.fontSize * heSo;
  if (phang.lineHeight) them.lineHeight = phang.lineHeight * heSo;
  return [style, them];
};

const taoBoc = (Goc, ten) => {
  const Boc = React.forwardRef((props, ref) => {
    const cd = layCaiDat();
    if (props.allowFontScaling === false) return React.createElement(Goc, { ...props, ref });
    if (cd.theoMay) {
      return React.createElement(Goc, { maxFontSizeMultiplier: GIOI_HAN_THEO_MAY, ...props, ref });
    }
    // Cỡ chữ của app: tắt phóng chữ theo máy, tự nhân cỡ chữ
    return React.createElement(Goc, { ...props, ref, allowFontScaling: false, style: cd.heSo === 1 ? props.style : nhanCoChu(props.style, cd.heSo) });
  });
  Boc.displayName = ten;
  return Boc;
};

const Text = taoBoc(RN.Text, 'Text');
const TextInput = taoBoc(RN.TextInput, 'TextInput');
// TextInput.State... (hàm tĩnh) lấy từ TextInput thật khi cần
['State'].forEach((k) => Object.defineProperty(TextInput, k, { get: () => RN.TextInput[k] }));

const ra = {};
// Chép "lối vào" của từng thứ trong react-native nhưng KHÔNG gọi tới (chỉ lấy khi app thật sự dùng)
Object.getOwnPropertyNames(RN).forEach((k) => {
  if (k === 'Text' || k === 'TextInput') return;
  Object.defineProperty(ra, k, { enumerable: true, configurable: true, get: () => RN[k] });
});
Object.defineProperty(ra, 'Text', { enumerable: true, value: Text });
Object.defineProperty(ra, 'TextInput', { enumerable: true, value: TextInput });

module.exports = ra;