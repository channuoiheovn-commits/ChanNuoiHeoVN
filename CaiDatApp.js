// ========================================================
// ⚙️ CÀI ĐẶT APP (lưu trên máy, mỗi điện thoại một cài đặt riêng)
// Hiện có: Cỡ chữ trong app. ChuCoDinh.js đọc cài đặt này để phóng / thu chữ toàn app.
// ========================================================
import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, Modal, ScrollView, Platform, ActivityIndicator, Alert, KeyboardAvoidingView } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import PhanLamLaiTuDau from './LamLaiTuDau'; // 🔄 mở ngay trong màn Cài đặt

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

// ⚙️ MÀN CÀI ĐẶT: mọi mục cùng 1 kiểu dòng (ô biểu tượng màu + tên + mô tả + giá trị ›),
// bấm vào dòng nào thì mở phần chỉnh của dòng đó ngay bên dưới (mỗi lần mở 1 mục).
// tenTrai / onLuuTenTrai / onLamLaiTuDau: chỉ truyền cho CHỦ TRẠI
const MAU_CHU = '#1b1f1d';
const MAU_PHU = '#8a929a';

const DongCaiDat = ({ icon, mauIcon, nenIcon, ten, mauTen, moTa, giaTri, mo, onPress, cuoi }) => (
  <TouchableOpacity activeOpacity={0.6} onPress={onPress}
    style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 12, borderBottomWidth: cuoi ? 0 : 0.5, borderBottomColor: '#eceef0' }}>
    <View style={{ width: 34, height: 34, borderRadius: 9, backgroundColor: nenIcon, alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
      <MaterialCommunityIcons name={icon} size={19} color={mauIcon} />
    </View>
    <View style={{ flex: 1 }}>
      <Text style={{ fontSize: 15, fontWeight: '700', color: mauTen || MAU_CHU }}>{ten}</Text>
      {moTa ? <Text style={{ fontSize: 12, color: MAU_PHU, marginTop: 1 }} numberOfLines={1}>{moTa}</Text> : null}
    </View>
    {giaTri ? <Text style={{ fontSize: 13, color: '#6c757d', fontWeight: '600', marginLeft: 8, maxWidth: 120 }} numberOfLines={1}>{giaTri}</Text> : null}
    <MaterialCommunityIcons name={mo ? 'chevron-up' : 'chevron-right'} size={20} color="#adb5bd" style={{ marginLeft: 4 }} />
  </TouchableOpacity>
);

const KhungNhom = ({ tieuDe, children }) => (
  <View style={{ marginTop: 14 }}>
    <Text style={{ fontSize: 11.5, fontWeight: '800', color: MAU_PHU, letterSpacing: 0.6, marginBottom: 6, marginLeft: 4 }}>{tieuDe}</Text>
    <View style={{ borderRadius: 12, borderWidth: 1, borderColor: '#eceef0', backgroundColor: '#ffffff', overflow: 'hidden' }}>{children}</View>
  </View>
);

// 🔑 Đổi mật khẩu (mở ngay dưới dòng "Đổi mật khẩu"): mật khẩu hiện tại + mới + nhập lại
const PhanDoiMatKhau = ({ onDoiMatKhau, onXong }) => {
  const [cu, setCu] = useState('');
  const [moi, setMoi] = useState('');
  const [lai, setLai] = useState('');
  const [hien, setHien] = useState(false);
  const [dang, setDang] = useState(false);
  const [loi, setLoi] = useState('');
  const du = cu && moi && lai;
  const doi = async () => {
    setLoi('');
    if (moi.length < 6) return setLoi('Mật khẩu mới cần ít nhất 6 ký tự.');
    if (moi !== lai) return setLoi('Hai lần nhập mật khẩu mới không khớp.');
    if (moi === cu) return setLoi('Mật khẩu mới phải khác mật khẩu hiện tại.');
    setDang(true);
    try { await onDoiMatKhau(cu, moi); setDang(false); onXong(); }
    catch (e) { setDang(false); setLoi((e && e.message) || 'Chưa đổi được mật khẩu, vui lòng thử lại.'); }
  };
  const o = { height: 42, borderWidth: 1, borderColor: '#dee2e6', borderRadius: 9, paddingHorizontal: 10, fontSize: 15, color: '#111111', backgroundColor: '#ffffff', marginTop: 8 };
  return (
    <View style={{ paddingHorizontal: 12, paddingBottom: 12 }}>
      <TextInput style={[o, { marginTop: 0 }]} value={cu} onChangeText={setCu} secureTextEntry={!hien} autoCapitalize="none" autoCorrect={false} placeholder="Mật khẩu hiện tại" placeholderTextColor="#adb5bd" />
      <TextInput style={o} value={moi} onChangeText={setMoi} secureTextEntry={!hien} autoCapitalize="none" autoCorrect={false} placeholder="Mật khẩu mới (ít nhất 6 ký tự)" placeholderTextColor="#adb5bd" />
      <TextInput style={o} value={lai} onChangeText={setLai} secureTextEntry={!hien} autoCapitalize="none" autoCorrect={false} placeholder="Nhập lại mật khẩu mới" placeholderTextColor="#adb5bd" />
      <TouchableOpacity onPress={() => setHien(!hien)} style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8 }} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
        <MaterialCommunityIcons name={hien ? 'eye-off-outline' : 'eye-outline'} size={17} color="#6c757d" />
        <Text style={{ fontSize: 12.5, color: '#6c757d', marginLeft: 5 }}>{hien ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}</Text>
      </TouchableOpacity>
      {loi ? <Text style={{ fontSize: 12.5, color: '#c82333', fontWeight: '600', marginTop: 8 }}>{loi}</Text> : null}
      <TouchableOpacity disabled={!du || dang} onPress={doi}
        style={{ marginTop: 10, paddingVertical: 11, borderRadius: 9, alignItems: 'center', backgroundColor: du ? '#e65100' : '#f0c8ad' }}>
        {dang ? <ActivityIndicator color="#ffffff" /> : <Text style={{ color: '#ffffff', fontWeight: 'bold', fontSize: 14.5 }}>Đổi mật khẩu</Text>}
      </TouchableOpacity>
    </View>
  );
};

export function ManHinhCaiDat({ visible, onClose, coChu, onDoiCoChu, tenTrai, onLuuTenTrai, soLieuLamLai, onLamLaiTuDau, onDoiMatKhau }) {
  const [ten, setTen] = useState(tenTrai || '');
  const [dangLuu, setDangLuu] = useState(false);
  const [mucMo, setMucMo] = useState(null); // 'TEN' | 'MAT_KHAU' | 'CO_CHU' | 'LAM_LAI' | null
  useEffect(() => { if (visible) { setTen(tenTrai || ''); setMucMo(null); } }, [visible, tenTrai]);
  const coChuDangChon = (CAC_CO_CHU.find((c) => c.ma === coChu) || CAC_CO_CHU[0]).ten;
  const coDoi = ten.trim() !== String(tenTrai || '').trim();
  const laChu = typeof onLuuTenTrai === 'function';
  const bat = (m) => setMucMo(mucMo === m ? null : m);

  const luuTen = async () => {
    const t = ten.trim();
    if (t.length < 2) return Alert.alert('Thông báo', 'Tên trại ít nhất 2 ký tự.');
    setDangLuu(true);
    try { await onLuuTenTrai(t); setMucMo(null); } catch (e) { Alert.alert('Lỗi', 'Chưa lưu được tên trại, vui lòng kiểm tra mạng và thử lại.'); }
    setDangLuu(false);
  };

  return (
    <Modal visible={!!visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: 18 }}>
        <View style={{ backgroundColor: '#f6f7f8', borderRadius: 16, paddingHorizontal: 14, paddingTop: 14, paddingBottom: 16, maxHeight: '88%' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={{ flex: 1, fontSize: 18, fontWeight: '900', color: MAU_CHU }}>Cài đặt</Text>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Text style={{ fontSize: 15, fontWeight: 'bold', color: '#e65100' }}>Xong</Text>
            </TouchableOpacity>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {laChu && (
              <KhungNhom tieuDe="TRẠI">
                <DongCaiDat icon="home-variant-outline" mauIcon="#e65100" nenIcon="#fff0e6" ten="Tên trại" moTa={tenTrai || 'Chưa đặt tên'}
                  mo={mucMo === 'TEN'} onPress={() => bat('TEN')} cuoi={mucMo !== 'TEN'} />
                {mucMo === 'TEN' && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingBottom: 12 }}>
                    <TextInput value={ten} onChangeText={setTen} maxLength={60} placeholder="VD: Trại heo Hòa Bình" placeholderTextColor="#adb5bd" autoFocus
                      style={{ flex: 1, height: 42, borderWidth: 1, borderColor: '#dee2e6', borderRadius: 9, paddingHorizontal: 10, fontSize: 15, color: '#111111', backgroundColor: '#ffffff' }} />
                    <TouchableOpacity disabled={!coDoi || dangLuu} onPress={luuTen}
                      style={{ height: 42, paddingHorizontal: 16, borderRadius: 9, justifyContent: 'center', backgroundColor: coDoi ? '#e65100' : '#f0c8ad' }}>
                      {dangLuu ? <ActivityIndicator color="#ffffff" /> : <Text style={{ color: '#ffffff', fontWeight: 'bold', fontSize: 14 }}>Lưu</Text>}
                    </TouchableOpacity>
                  </View>
                )}
              </KhungNhom>
            )}

            {typeof onDoiMatKhau === 'function' && (
              <KhungNhom tieuDe="TÀI KHOẢN">
                <DongCaiDat icon="lock-outline" mauIcon="#6f42c1" nenIcon="#f1ebfb" ten="Đổi mật khẩu" moTa="Mật khẩu đăng nhập của chủ trại"
                  mo={mucMo === 'MAT_KHAU'} onPress={() => bat('MAT_KHAU')} cuoi={mucMo !== 'MAT_KHAU'} />
                {mucMo === 'MAT_KHAU' && <PhanDoiMatKhau onDoiMatKhau={onDoiMatKhau} onXong={() => setMucMo(null)} />}
              </KhungNhom>
            )}

            <KhungNhom tieuDe="HIỂN THỊ">
              <DongCaiDat icon="format-size" mauIcon="#0b6e99" nenIcon="#e8f4fa" ten="Cỡ chữ trong app" moTa="Chỉ áp dụng trên điện thoại này" giaTri={coChuDangChon}
                mo={mucMo === 'CO_CHU'} onPress={() => bat('CO_CHU')} cuoi={mucMo !== 'CO_CHU'} />
              {mucMo === 'CO_CHU' && (
                <View style={{ paddingHorizontal: 12, paddingBottom: 10 }}>
                  {CAC_CO_CHU.map((c, i) => {
                    const chon = coChu === c.ma;
                    return (
                      <TouchableOpacity key={c.ma} activeOpacity={0.7} onPress={() => onDoiCoChu(c.ma)}
                        style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 4, borderTopWidth: i ? 0.5 : 0, borderTopColor: '#f1f3f5' }}>
                        <View style={{ flex: 1 }}>
                          {/* Chữ mẫu: hiện đúng cỡ của lựa chọn đó (không bị cỡ chữ hiện tại nhân thêm) */}
                          <Text allowFontScaling={false} style={{ fontSize: c.theoMay ? 15 : 15 * c.heSo, fontWeight: chon ? '800' : '500', color: chon ? '#0b6e99' : MAU_CHU }}>{c.ten}</Text>
                          {c.phu ? <Text allowFontScaling={false} style={{ fontSize: 11.5, color: MAU_PHU, marginTop: 1 }}>{c.phu}</Text> : null}
                        </View>
                        {chon ? <MaterialCommunityIcons name="check" size={20} color="#0b6e99" /> : null}
                      </TouchableOpacity>
                    );
                  })}
                  <Text style={{ fontSize: 11.5, color: MAU_PHU, marginTop: 4, lineHeight: 16 }}>
                    Chữ quá to có thể làm một vài ô bị chật. Nếu thấy vỡ giao diện, hãy chọn cỡ nhỏ hơn.
                  </Text>
                </View>
              )}
            </KhungNhom>

            {typeof onLamLaiTuDau === 'function' && (
              <KhungNhom tieuDe="DỮ LIỆU">
                <DongCaiDat icon="restore" mauIcon="#c82333" nenIcon="#fdecea" ten="Làm lại từ đầu" mauTen="#c82333"
                  moTa="Xóa nhật ký, mã tai, heo thịt để nhập lại" mo={mucMo === 'LAM_LAI'} onPress={() => bat('LAM_LAI')} cuoi={mucMo !== 'LAM_LAI'} />
                {mucMo === 'LAM_LAI' && <PhanLamLaiTuDau soLieu={soLieuLamLai || {}} onXoa={onLamLaiTuDau} onXong={onClose} />}
              </KhungNhom>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}