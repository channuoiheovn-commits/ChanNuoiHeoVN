// ========================================================
// ⚙️ CÀI ĐẶT APP (lưu trên máy, mỗi điện thoại một cài đặt riêng)
// Hiện có: Cỡ chữ trong app. ChuCoDinh.js đọc cài đặt này để phóng / thu chữ toàn app.
// ========================================================
import React from 'react';
import { View, Text, TouchableOpacity, Modal, ScrollView, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const KHOA_CO_CHU = 'PIGVN_CO_CHU';

export const CAC_CO_CHU = [
  { ma: 'MAY', ten: 'Theo điện thoại', phu: 'To nhỏ theo cài đặt của máy (tối đa 1,5 lần)', theoMay: true, heSo: 1 },
  { ma: 'NHO', ten: 'Nhỏ', heSo: 0.9 },
  { ma: 'VUA', ten: 'Vừa', heSo: 1 },
  { ma: 'LON', ten: 'Lớn', heSo: 1.15 },
  { ma: 'RAT_LON', ten: 'Rất lớn', heSo: 1.3 },
];

const ganCoChu = (ma) => {
  const c = CAC_CO_CHU.find((x) => x.ma === ma) || CAC_CO_CHU[0];
  global.__pigvnCoChu = { theoMay: !!c.theoMay, heSo: c.heSo };
  return c.ma;
};

// Đọc cỡ chữ đã lưu (gọi 1 lần lúc mở app)
export const docCoChu = async () => {
  try { return ganCoChu(await AsyncStorage.getItem(KHOA_CO_CHU)); } catch (e) { return ganCoChu('MAY'); }
};
export const luuCoChu = async (ma) => {
  const m = ganCoChu(ma);
  try { await AsyncStorage.setItem(KHOA_CO_CHU, m); } catch (e) { /* lưu không được thì vẫn dùng tới lúc tắt app */ }
  return m;
};

export function ManHinhCaiDat({ visible, onClose, coChu, onDoiCoChu }) {
  return (
    <Modal visible={!!visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: 18 }}>
        <View style={{ backgroundColor: '#ffffff', borderRadius: 16, padding: 16, maxHeight: '88%' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
            <Text style={{ flex: 1, fontSize: 17, fontWeight: '900', color: '#1b1f1d' }}>⚙️ Cài đặt</Text>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Text style={{ fontSize: 15, fontWeight: 'bold', color: '#e65100' }}>Xong</Text>
            </TouchableOpacity>
          </View>
          <ScrollView>
            <Text style={{ fontSize: 13, fontWeight: '900', color: '#495057', marginTop: 8 }}>Cỡ chữ trong app</Text>
            <Text style={{ fontSize: 11.5, color: '#8a929a', marginTop: 2, marginBottom: 8 }}>Chỉ áp dụng trên điện thoại này.</Text>
            {CAC_CO_CHU.map((c) => {
              const chon = coChu === c.ma;
              return (
                <TouchableOpacity key={c.ma} activeOpacity={0.7} onPress={() => onDoiCoChu(c.ma)}
                  style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 11, paddingHorizontal: 12, borderRadius: 10, borderWidth: chon ? 1.5 : 1, borderColor: chon ? '#e65100' : '#e9ecef', backgroundColor: chon ? '#fff4ec' : '#ffffff', marginBottom: 6 }}>
                  <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: chon ? '#e65100' : '#adb5bd', alignItems: 'center', justifyContent: 'center', marginRight: 10 }}>
                    {chon ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: '#e65100' }} /> : null}
                  </View>
                  <View style={{ flex: 1 }}>
                    {/* Chữ mẫu: hiện đúng cỡ của lựa chọn đó (không bị cỡ chữ hiện tại nhân thêm) */}
                    <Text allowFontScaling={false} style={{ fontSize: c.theoMay ? 15 : 15 * c.heSo, fontWeight: chon ? '800' : '600', color: '#1b1f1d' }}>{c.ten}</Text>
                    {c.phu ? <Text allowFontScaling={false} style={{ fontSize: 11.5, color: '#8a929a', marginTop: 1 }}>{c.phu}</Text> : null}
                  </View>
                </TouchableOpacity>
              );
            })}
            <Text style={{ fontSize: 11.5, color: '#8a929a', marginTop: 4, lineHeight: 17 }}>
              Chữ quá to có thể làm một vài ô bị chật. Nếu thấy vỡ giao diện, hãy chọn cỡ nhỏ hơn.
            </Text>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}