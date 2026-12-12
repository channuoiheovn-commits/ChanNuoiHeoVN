// ========================================================
// ✅ THÔNG BÁO NHỎ (toast): dải nhỏ hiện ở cuối màn hình rồi tự ẩn sau vài giây.
// Thay cho hộp Alert "Thành công 🎉" của hệ thống: gọn, hợp giao diện app,
// và không làm kẹt iPhone khi Alert bật đúng lúc cửa sổ đang đóng.
//
// Cách dùng:
//   import { baoNho } from './ThongBaoNho';
//   baoNho('Đã bán 10 con heo 21 tuần');          // xanh: thành công
//   baoNho('Chưa lưu được', 'loi');                // đỏ: lỗi nhẹ
// Đặt <KhayThongBaoNho /> 1 lần ở cuối màn hình chính (App.js).
// ========================================================
import React, { useEffect, useRef, useState } from 'react';
import { Animated, View, Platform } from 'react-native';
import { Text } from './ChuCoDinh'; // 🔠 Text / TextInput có chỉnh cỡ chữ theo Cài đặt

let datThongBao = null; // khay đang hiển thị đăng ký vào đây

// cho: số mili giây đợi trước khi hiện (để cửa sổ vừa đóng mờ hẳn rồi mới hiện)
export const baoNho = (noiDung, loai = 'ok', cho = 0) => {
  const hien = () => { if (typeof datThongBao === 'function') datThongBao({ noiDung: String(noiDung || 'Đã lưu'), loai, lan: Date.now() }); };
  if (cho > 0) setTimeout(hien, cho); else hien();
};

const MAU = {
  ok: { nen: '#1f6f4a', bieuTuong: '✓' },
  loi: { nen: '#b42318', bieuTuong: '!' },
  tin: { nen: '#334155', bieuTuong: 'i' },
};

export function KhayThongBaoNho({ cachDay = 120 }) {
  const [tb, setTb] = useState(null);
  const anim = useRef(new Animated.Value(0)).current;
  const hen = useRef(null);

  useEffect(() => {
    datThongBao = setTb;
    return () => { if (datThongBao === setTb) datThongBao = null; };
  }, []);

  useEffect(() => {
    if (!tb) return undefined;
    if (hen.current) clearTimeout(hen.current);
    anim.setValue(0);
    Animated.timing(anim, { toValue: 1, duration: 200, useNativeDriver: true }).start();
    hen.current = setTimeout(() => {
      Animated.timing(anim, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => setTb(null));
    }, 2600);
    return () => { if (hen.current) clearTimeout(hen.current); };
  }, [tb && tb.lan]);

  if (!tb) return null;
  const m = MAU[tb.loai] || MAU.ok;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 16, right: 16, bottom: cachDay, alignItems: 'center', zIndex: 99999, elevation: 30 }}>
      <Animated.View style={{
        flexDirection: 'row', alignItems: 'center', maxWidth: 480, backgroundColor: m.nen, borderRadius: 12,
        paddingVertical: 11, paddingHorizontal: 14,
        shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 8, shadowOffset: { width: 0, height: 3 },
        opacity: anim, transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }],
      }}>
        <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center', marginRight: 10 }}>
          <Text style={{ color: '#ffffff', fontSize: 13, fontWeight: '900' }}>{m.bieuTuong}</Text>
        </View>
        <Text style={{ flexShrink: 1, color: '#ffffff', fontSize: 14, fontWeight: '700', lineHeight: Platform.OS === 'ios' ? 19 : 20 }}>{tb.noiDung}</Text>
      </Animated.View>
    </View>
  );
}