// ========================================================
// 🔄 LÀM LẠI TỪ ĐẦU (⚙️ Cài đặt, chỉ chủ trại)
// Mở ngay trong màn Cài đặt. Chọn phần muốn xóa -> hỏi lại -> gõ XOA. KHÔNG xóa: tài khoản, thành viên, tên trại,
// định mức cám, sơ đồ trại, các ô chuồng đã tạo (ô vẫn còn, chỉ trống heo).
// ========================================================
import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, Alert } from 'react-native';

const PHAN = [
  { ma: 'nhatKy', ten: 'Nhật ký Nhập liệu', phu: 'Phối, đẻ, cai sữa, thải… kèm hao hụt, cộng/tách, việc chuồng đẻ. Nếu giữ Sổ mã tai, mọi nái sẽ về "Chờ phối".' },
  { ma: 'maTai', ten: 'Sổ mã tai', phu: 'Toàn bộ mã tai nái, kể cả nái đã thải.' },
  { ma: 'heoThit', ten: 'Dữ liệu heo thịt', phu: 'Nhập, bán, hao hụt, luân chuyển, cám, thuốc của mọi ô. Các ô chuồng đã tạo vẫn giữ (trống heo).' },
];

// Hiện NGAY TRONG màn Cài đặt (mở ra dưới dòng "Làm lại từ đầu"), không mở cửa sổ riêng.
// onXong: đóng màn Cài đặt; xóa chạy sau khi đã đóng (iPhone không kẹt màn hình)
export default function PhanLamLaiTuDau({ soLieu, onXoa, onXong }) {
  const [chon, setChon] = useState({});
  const [buoc, setBuoc] = useState(1);
  const [chu, setChu] = useState('');

  const cacChon = PHAN.filter((p) => chon[p.ma] && (soLieu[p.ma] || 0) > 0);
  const tongDong = cacChon.reduce((t, p) => t + (soLieu[p.ma] || 0), 0);
  const dungChu = chu.trim().toUpperCase() === 'XOA';

  const tiepTuc = () => {
    if (!cacChon.length) return Alert.alert('Thông báo', 'Chọn ít nhất 1 phần có dữ liệu để xóa.');
    Alert.alert(
      'Xóa dữ liệu đã chọn?',
      `${cacChon.map((p) => `• ${p.ten}: ${soLieu[p.ma]} dòng`).join('\n')}\n\nDữ liệu bị xóa vĩnh viễn, không lấy lại được.`,
      [{ text: 'Hủy', style: 'cancel' }, { text: 'Tiếp tục', style: 'destructive', onPress: () => { setChu(''); setBuoc(2); } }]
    );
  };

  const xoa = () => {
    const ds = {};
    cacChon.forEach((p) => { ds[p.ma] = true; });
    if (typeof onXong === 'function') onXong();
    setTimeout(() => onXoa(ds), 450);
  };

  if (buoc === 2) {
    return (
      <View style={{ paddingHorizontal: 12, paddingBottom: 12 }}>
        <Text style={{ fontSize: 13, color: '#495057', lineHeight: 19 }}>
          Sẽ xóa {cacChon.map((p) => p.ten.toLowerCase()).join(', ')} ({tongDong} dòng). Gõ chữ <Text style={{ fontWeight: '900', color: '#c82333' }}>XOA</Text> để xác nhận.
        </Text>
        <TextInput value={chu} onChangeText={setChu} autoCapitalize="characters" autoCorrect={false} placeholder="XOA" placeholderTextColor="#ced4da" autoFocus
          style={{ height: 44, borderWidth: 1.5, borderColor: '#f5c6cb', borderRadius: 9, textAlign: 'center', fontSize: 18, fontWeight: '900', color: '#c82333', marginTop: 10, backgroundColor: '#ffffff' }} />
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
          <TouchableOpacity onPress={() => setBuoc(1)} style={{ flex: 1, paddingVertical: 11, borderRadius: 9, backgroundColor: '#f1f3f5', alignItems: 'center' }}>
            <Text style={{ fontWeight: 'bold', color: '#495057' }}>‹ Quay lại</Text>
          </TouchableOpacity>
          <TouchableOpacity disabled={!dungChu} onPress={xoa}
            style={{ flex: 1, paddingVertical: 11, borderRadius: 9, alignItems: 'center', backgroundColor: dungChu ? '#c82333' : '#f1aeb5' }}>
            <Text style={{ fontWeight: 'bold', color: '#ffffff' }}>XÓA TẤT CẢ</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={{ paddingHorizontal: 12, paddingBottom: 12 }}>
      {PHAN.map((p, i) => {
        const so = soLieu[p.ma] || 0;
        const bat = !!chon[p.ma] && so > 0;
        return (
          <TouchableOpacity key={p.ma} activeOpacity={0.7} disabled={so === 0} onPress={() => setChon({ ...chon, [p.ma]: !chon[p.ma] })}
            style={{ flexDirection: 'row', paddingVertical: 10, paddingHorizontal: 2, borderTopWidth: i ? 0.5 : 0, borderTopColor: '#f1f3f5', opacity: so === 0 ? 0.45 : 1 }}>
            <View style={{ width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: bat ? '#c82333' : '#ced4da', backgroundColor: bat ? '#c82333' : '#ffffff', alignItems: 'center', justifyContent: 'center', marginRight: 10, marginTop: 1 }}>
              {bat ? <Text style={{ color: '#ffffff', fontSize: 13, fontWeight: '900' }}>✓</Text> : null}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 14.5, fontWeight: '700', color: '#1b1f1d' }}>{p.ten} <Text style={{ fontSize: 12.5, fontWeight: '500', color: '#8a929a' }}>· {so} dòng</Text></Text>
              <Text style={{ fontSize: 11.5, color: '#8a929a', marginTop: 2, lineHeight: 16 }}>{p.phu}</Text>
            </View>
          </TouchableOpacity>
        );
      })}
      <Text style={{ fontSize: 11.5, color: '#8a929a', marginTop: 4, lineHeight: 16 }}>Không xóa: tài khoản, thành viên, tên trại, định mức cám, sơ đồ trại.</Text>
      <TouchableOpacity onPress={tiepTuc} activeOpacity={0.7}
        style={{ marginTop: 10, paddingVertical: 11, borderRadius: 9, alignItems: 'center', backgroundColor: cacChon.length ? '#c82333' : '#f1aeb5' }}>
        <Text style={{ color: '#ffffff', fontWeight: 'bold', fontSize: 14.5 }}>{cacChon.length ? `Xóa ${tongDong} dòng đã chọn` : 'Chọn phần muốn xóa'}</Text>
      </TouchableOpacity>
    </View>
  );
}