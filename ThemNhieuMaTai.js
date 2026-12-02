// ========================================================
// ➕ THÊM NHIỀU MÃ TAI MỘT LÚC (mã chạy theo số)
// VD: chữ đầu "A", từ 1 đến 159 -> A1, A2 ... A159. Gõ "001" thì giữ đủ 3 số: A001 ... A159
// Mã đã có trong sổ (kể cả nái thải) tự bỏ qua, báo đỏ ở phần xem trước.
// ========================================================
import React, { useState, useMemo } from 'react';
import { View, Text, TextInput, TouchableOpacity, Modal, ScrollView, KeyboardAvoidingView, Platform, ActivityIndicator, Alert } from 'react-native';

export const TOI_DA_MOT_LAN = 500;

const chuanMa = (x) => (x === undefined || x === null ? '' : String(x).toUpperCase().trim());

// Tạo danh sách mã từ chữ đầu + khoảng số
export const taoDanhSachMa = (tienTo, tuChu, denChu) => {
  const tu = parseInt(String(tuChu || '').trim(), 10);
  const den = parseInt(String(denChu || '').trim(), 10);
  if (!Number.isFinite(tu) || !Number.isFinite(den) || tu < 0 || den < tu) return [];
  const tuSach = String(tuChu).trim();
  const doDai = tuSach.length > 1 && tuSach[0] === '0' ? tuSach.length : 0; // "001" -> đệm đủ 3 số
  const dau = chuanMa(tienTo);
  const ds = [];
  for (let n = tu; n <= den && ds.length <= TOI_DA_MOT_LAN; n++) ds.push(dau + (doDai ? String(n).padStart(doDai, '0') : String(n)));
  return ds;
};

const o = { borderWidth: 1.2, borderColor: '#ffd3b6', borderRadius: 8, paddingHorizontal: 10, height: 42, fontSize: 15, color: '#111111', backgroundColor: '#ffffff' };
const nhan = { fontSize: 12, fontWeight: '800', color: '#495057', marginBottom: 4, marginTop: 10 };

export default function ThemNhieuMaTai({ danhSachMaTai, danhSachLuaHeo, onLuu }) {
  const [mo, setMo] = useState(false);
  const [tienTo, setTienTo] = useState('');
  const [tu, setTu] = useState('');
  const [den, setDen] = useState('');
  const [giong, setGiong] = useState('');
  const [lua, setLua] = useState('Hậu Bị');
  const [dangLuu, setDangLuu] = useState(false);

  const maDaCo = useMemo(() => {
    const s = new Set();
    (Array.isArray(danhSachMaTai) ? danhSachMaTai : []).forEach((h) => { if (h && h.maTai && h.actionType !== 'mt_delete' && h.syncStatus !== 'delete') s.add(chuanMa(h.maTai)); });
    return s;
  }, [danhSachMaTai]);

  const tatCa = useMemo(() => taoDanhSachMa(tienTo, tu, den), [tienTo, tu, den]);
  const quaNhieu = tatCa.length > TOI_DA_MOT_LAN;
  const trung = tatCa.filter((m) => maDaCo.has(m));
  const moi = tatCa.filter((m) => !maDaCo.has(m));
  const cacLua = ['Hậu Bị', ...(Array.isArray(danhSachLuaHeo) ? danhSachLuaHeo : []).map((x) => String(x).trim()).filter((x) => x && !/chọn/i.test(x) && x !== 'Hậu Bị')];

  const dong = () => { if (!dangLuu) setMo(false); };
  const xoaForm = () => { setTienTo(''); setTu(''); setDen(''); setGiong(''); setLua('Hậu Bị'); };

  const luu = () => {
    if (!tatCa.length) return Alert.alert('Thông báo', 'Nhập số bắt đầu và số kết thúc (số kết thúc phải lớn hơn hoặc bằng số bắt đầu).');
    if (quaNhieu) return Alert.alert('Thông báo', `Mỗi lần tạo tối đa ${TOI_DA_MOT_LAN} mã. Bạn chia làm nhiều lần nhé.`);
    if (!moi.length) return Alert.alert('Thông báo', 'Tất cả mã này đã có trong sổ, không có mã mới để tạo.');
    Alert.alert(
      `Tạo ${moi.length} mã tai?`,
      `${moi[0]} → ${moi[moi.length - 1]}\nGiống: ${giong.trim() || 'Nái Nhà'} · Lứa: ${lua}${trung.length ? `\nBỏ qua ${trung.length} mã đã có trong sổ.` : ''}`,
      [{ text: 'Hủy', style: 'cancel' }, { text: 'Tạo', onPress: async () => {
        setDangLuu(true);
        try {
          await onLuu(moi, giong.trim() || 'Nái Nhà', lua);
          setDangLuu(false); setMo(false); xoaForm();
        } catch (e) {
          setDangLuu(false);
          setTimeout(() => Alert.alert('Lỗi', 'Chưa lưu được, vui lòng kiểm tra mạng và thử lại.'), Platform.OS === 'ios' ? 400 : 0);
        }
      } }]
    );
  };

  const xemTruoc = (ds) => (ds.length <= 8 ? ds.join(', ') : `${ds.slice(0, 4).join(', ')} … ${ds.slice(-2).join(', ')}`);

  return (
    <>
      <TouchableOpacity onPress={() => setMo(true)} activeOpacity={0.6}
        style={{ paddingVertical: 8, borderRadius: 6, alignItems: 'center', marginTop: 8, borderWidth: 1.2, borderColor: '#e65100', backgroundColor: '#fff8f3' }}>
        <Text style={{ color: '#e65100', fontWeight: 'bold', fontSize: 13 }}>＋ Thêm nhiều mã tai một lúc</Text>
      </TouchableOpacity>

      <Modal visible={mo} transparent animationType="fade" onRequestClose={dong}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-start', paddingTop: Platform.OS === 'ios' ? 60 : 30 }}>
          <View style={{ marginHorizontal: 14, backgroundColor: '#ffffff', borderRadius: 14, maxHeight: '92%', overflow: 'hidden' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f1f2f6' }}>
              <Text style={{ fontSize: 16, fontWeight: '900', color: '#1a1f23' }}>➕ Thêm nhiều mã tai</Text>
              <TouchableOpacity onPress={dong} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}><Text style={{ fontSize: 15, color: '#e65100', fontWeight: 'bold' }}>Đóng ✕</Text></TouchableOpacity>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 14, paddingTop: 4 }} automaticallyAdjustKeyboardInsets>
              <Text style={nhan}>Chữ đầu mã (không bắt buộc)</Text>
              <TextInput style={o} value={tienTo} onChangeText={(t) => setTienTo(t.toUpperCase().replace(/\s/g, '').slice(0, 6))} placeholder="VD: A  (bỏ trống nếu mã chỉ có số)" placeholderTextColor="#adb5bd" autoCapitalize="characters" />

              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Text style={nhan}>Từ số</Text>
                  <TextInput style={o} value={tu} onChangeText={(t) => setTu(t.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" placeholder="VD: 1" placeholderTextColor="#adb5bd" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={nhan}>Đến số</Text>
                  <TextInput style={o} value={den} onChangeText={(t) => setDen(t.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" placeholder="VD: 159" placeholderTextColor="#adb5bd" />
                </View>
              </View>

              <Text style={nhan}>Giống (chung cho cả lô)</Text>
              <TextInput style={o} value={giong} onChangeText={setGiong} placeholder="Mặc định: Nái Nhà" placeholderTextColor="#adb5bd" maxLength={40} />

              <Text style={nhan}>Lứa đẻ</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 6 }}>
                {cacLua.map((l) => (
                  <TouchableOpacity key={l} onPress={() => setLua(l)}
                    style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16, borderWidth: 1, borderColor: lua === l ? '#e65100' : '#dee2e6', backgroundColor: lua === l ? '#fff0e6' : '#ffffff' }}>
                    <Text style={{ fontSize: 13, fontWeight: lua === l ? '900' : '600', color: lua === l ? '#e65100' : '#495057' }}>{l}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              {/* 👀 XEM TRƯỚC */}
              {tatCa.length > 0 && (
                <View style={{ marginTop: 14, padding: 10, borderRadius: 10, backgroundColor: '#f8f9fa', borderWidth: 1, borderColor: '#e9ecef' }}>
                  {quaNhieu ? (
                    <Text style={{ fontSize: 13, color: '#c82333', fontWeight: '800' }}>Mỗi lần tạo tối đa {TOI_DA_MOT_LAN} mã. Bạn chia làm nhiều lần nhé.</Text>
                  ) : (<>
                    <Text style={{ fontSize: 13.5, fontWeight: '900', color: '#1e7e34' }}>Sẽ tạo {moi.length} mã mới</Text>
                    {moi.length > 0 && <Text style={{ fontSize: 12.5, color: '#007bff', fontWeight: '700', marginTop: 3 }}>{xemTruoc(moi)}</Text>}
                    {trung.length > 0 && (<>
                      <Text style={{ fontSize: 13, fontWeight: '900', color: '#c82333', marginTop: 8 }}>Bỏ qua {trung.length} mã đã có trong sổ</Text>
                      <Text style={{ fontSize: 12.5, color: '#c82333', marginTop: 3 }}>{xemTruoc(trung)}</Text>
                    </>)}
                  </>)}
                </View>
              )}

              <TouchableOpacity onPress={luu} disabled={dangLuu} activeOpacity={0.6}
                style={{ marginTop: 14, backgroundColor: moi.length && !quaNhieu ? '#e65100' : '#f0a875', paddingVertical: 12, borderRadius: 8, alignItems: 'center' }}>
                {dangLuu ? <ActivityIndicator color="#ffffff" /> : <Text style={{ color: '#ffffff', fontWeight: 'bold', fontSize: 15 }}>{moi.length && !quaNhieu ? `TẠO ${moi.length} MÃ TAI` : 'TẠO MÃ TAI'}</Text>}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}