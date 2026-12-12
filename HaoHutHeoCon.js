// ========================================================
// 🐖 HAO HỤT & GHÉP BẦY HEO CON THEO MẸ (tab Heo đang đẻ)
// - Trên thẻ nái: "Chọn nuôi 12 · Hao 2 · Cộng +1 · Còn 11" + 2 nút "− Hao hụt" / "+ Cộng thêm"
// - Dữ liệu nằm trong dòng ổ ở Viec_Chuong_De (xem useViecChuongDe trong ViecChuongDe.js)
// ========================================================
import React, { useState } from 'react';
import { KhungChupAnh, HangAnh, taiAnhLen } from './AnhChup'; // 📷 ảnh chụp kèm hao hụt heo con
import { View, TouchableOpacity, Modal, ScrollView, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { Text, TextInput } from './ChuCoDinh'; // 🔠 Text / TextInput có chỉnh cỡ chữ theo Cài đặt
import ChonNgay from './ChonNgay';
import { formatVNDate, parseToDateObject } from './DateUtils';

export const LY_DO_HAO = ['Đè', 'Tiêu chảy', 'Yếu/còi', 'Dị tật', 'Khác'];

// Dòng tóm tắt trên thẻ nái
export function TomTatHaoHut({ du, maTai, onHao, onGhep, onChiTiet }) {
  const nai = du && du.naiTuThe(maTai);
  if (!nai) return null;
  const s = du.soConCuaO(nai);
  const coThayDoi = s.hao > 0 || s.ghep !== 0;
  const lyDo = Object.entries(s.theoLyDo).map(([k, v]) => `${k} ${v}`).join(' · ');
  return (
    <View style={{ marginTop: 6 }}>
      <TouchableOpacity activeOpacity={coThayDoi ? 0.6 : 1} onPress={() => coThayDoi && onChiTiet(nai)}
        style={{ backgroundColor: s.hao > 0 ? '#fff1f0' : '#f6f8f5', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 5, borderWidth: 1, borderColor: s.hao > 0 ? '#f5c2bd' : '#e4e7e2' }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ fontSize: 10.5, color: '#5b625e', fontWeight: '700' }} allowFontScaling={false}>Heo con hiện có</Text>
          <Text style={{ fontSize: 13, fontWeight: '900', color: '#1b1f1d' }} allowFontScaling={false}>{s.conLai} con</Text>
        </View>
        {coThayDoi ? (
          <Text style={{ fontSize: 10, color: '#b42318', marginTop: 2, fontWeight: '700' }} numberOfLines={2} allowFontScaling={false}>
            Nuôi {s.chonNuoi}{s.hao ? ` · Hao ${s.hao}` : ''}{s.ghep ? ` · Ghép ${s.ghep > 0 ? '+' : ''}${s.ghep}` : ''}{lyDo ? `\n${lyDo}` : ''} ›
          </Text>
        ) : (
          <Text style={{ fontSize: 10, color: '#8a929a', marginTop: 2 }} allowFontScaling={false}>Chưa có hao hụt</Text>
        )}
      </TouchableOpacity>
      <View style={{ flexDirection: 'row', gap: 5, marginTop: 5 }}>
        <TouchableOpacity onPress={() => onHao(nai)} style={{ flex: 1, paddingVertical: 7, borderRadius: 6, backgroundColor: '#b42318', alignItems: 'center' }}>
          <Text style={{ color: '#ffffff', fontSize: 11, fontWeight: '800' }} allowFontScaling={false}>− Hao hụt</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => onGhep(nai)} style={{ flex: 1, paddingVertical: 7, borderRadius: 6, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#9aa5a0', alignItems: 'center' }}>
          <Text style={{ color: '#1b1f1d', fontSize: 11, fontWeight: '800' }} allowFontScaling={false}>+ Cộng thêm</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const SoCon = ({ value, onChange, max }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
    <TouchableOpacity onPress={() => onChange(Math.max(1, value - 1))} style={{ width: 44, height: 44, borderRadius: 10, backgroundColor: '#f1f3f5', alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontSize: 22, fontWeight: '900', color: '#495057' }}>−</Text>
    </TouchableOpacity>
    <Text style={{ fontSize: 24, fontWeight: '900', color: '#1b1f1d', minWidth: 44, textAlign: 'center' }}>{value}</Text>
    <TouchableOpacity onPress={() => onChange(max ? Math.min(max, value + 1) : value + 1)} style={{ width: 44, height: 44, borderRadius: 10, backgroundColor: '#f1f3f5', alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontSize: 22, fontWeight: '900', color: '#495057' }}>+</Text>
    </TouchableOpacity>
    <Text style={{ fontSize: 13, color: '#5b625e' }}>con</Text>
  </View>
);

// nhung = vẽ ngay trong cửa sổ đang mở (không mở cửa sổ mới chồng lên -> iPhone không bị kẹt)
const KhungModal = ({ tieuDe, phu, children, onClose, nhung }) => nhung ? (
  <View>
    <Text style={{ fontSize: 16, fontWeight: '900', color: '#1b1f1d' }}>{tieuDe}</Text>
    {phu ? <Text style={{ fontSize: 12, color: '#5b625e', marginTop: 2, marginBottom: 10 }}>{phu}</Text> : null}
    {children}
  </View>
) : (
  <Modal visible transparent animationType="fade" onRequestClose={onClose}>
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: 18 }}>
      <View style={{ backgroundColor: '#ffffff', borderRadius: 14, padding: 16, maxHeight: '88%' }}>
        <Text style={{ fontSize: 16, fontWeight: '900', color: '#1b1f1d' }}>{tieuDe}</Text>
        {phu ? <Text style={{ fontSize: 12, color: '#5b625e', marginTop: 2, marginBottom: 10 }}>{phu}</Text> : null}
        <ScrollView keyboardShouldPersistTaps="handled" style={{ flexShrink: 1 }}>{children}</ScrollView>
      </View>
    </KeyboardAvoidingView>
  </Modal>
);

const NutCuoi = ({ onHuy, onLuu, chuLuu = 'Lưu', mau = '#b42318' }) => (
  <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
    <TouchableOpacity onPress={onHuy} style={{ flex: 1, paddingVertical: 12, borderRadius: 8, backgroundColor: '#f1f3f5', alignItems: 'center' }}>
      <Text style={{ fontWeight: 'bold', color: '#495057' }}>Hủy</Text>
    </TouchableOpacity>
    <TouchableOpacity onPress={onLuu} style={{ flex: 1.4, paddingVertical: 12, borderRadius: 8, backgroundColor: mau, alignItems: 'center' }}>
      <Text style={{ fontWeight: '900', color: '#ffffff' }}>{chuLuu}</Text>
    </TouchableOpacity>
  </View>
);

const nhanO = { fontSize: 12, fontWeight: 'bold', color: '#495057', marginBottom: 6, marginTop: 12 };
const oGhiChu = { borderWidth: 1, borderColor: '#ced4da', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, minHeight: 44, fontSize: 14, color: '#1b1f1d', backgroundColor: '#ffffff' };

// − Nhập hao hụt
export function ModalNhapHao({ du, nai, onClose, nhung }) {
  const [soCon, setSoCon] = useState(1);
  const [lyDo, setLyDo] = useState('');
  const [ngay, setNgay] = useState(formatVNDate(new Date()));
  const [ghiChu, setGhiChu] = useState('');
  const [anhCho, setAnhCho] = useState([]); // 📷 ảnh chụp (không bắt buộc)
  const [dangLuu, setDangLuu] = useState(false);
  if (!nai) return null;
  const s = du.soConCuaO(nai);
  const luu = async () => {
    if (dangLuu) return;
    if (!lyDo) return Alert.alert('Thiếu lý do', 'Vui lòng chọn lý do hao hụt.');
    if (soCon > s.conLai) return Alert.alert('Quá số heo', `Ổ này hiện chỉ còn ${s.conLai} con.`);
    let anh = [];
    let loiAnh = false;
    if (anhCho.length) {
      setDangLuu(true);
      try { anh = await taiAnhLen(anhCho, 'hao_heo_con'); } catch (e) { loiAnh = true; }
      setDangLuu(false);
    }
    du.ghiHaoHut(nai, { soCon, lyDo, ghiChu, ngay: parseToDateObject(ngay) || new Date(), anh });
    onClose();
    if (loiAnh) setTimeout(() => Alert.alert('Chưa gửi được ảnh', 'Hao hụt đã lưu, nhưng ảnh chưa gửi lên được (mạng yếu hoặc chưa bật lưu ảnh).'), 900);
  };
  return (
    <KhungModal nhung={nhung} tieuDe={`Hao hụt heo con · ${nai.maTai}`} phu={`Đẻ ${formatVNDate(nai.ngayDe)} · hiện còn ${s.conLai} con`} onClose={onClose}>
      <Text style={nhanO}>Số con</Text>
      <SoCon value={soCon} onChange={setSoCon} max={Math.max(1, s.conLai)} />
      <Text style={nhanO}>Lý do</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {LY_DO_HAO.map((l) => (
          <TouchableOpacity key={l} onPress={() => setLyDo(l)} style={{ paddingHorizontal: 12, paddingVertical: 9, borderRadius: 18, borderWidth: 1.5, borderColor: lyDo === l ? '#b42318' : '#dee2e6', backgroundColor: lyDo === l ? '#b42318' : '#ffffff' }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: lyDo === l ? '#ffffff' : '#343a40' }}>{l}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <View style={{ marginTop: 12 }}><ChonNgay value={ngay} onChange={setNgay} mau="#b42318" nhan="Ngày" /></View>
      <Text style={[nhanO, { marginTop: 0 }]}>Ghi chú (nếu có)</Text>
      <TextInput value={ghiChu} onChangeText={setGhiChu} placeholder="VD: đè lúc đêm, ổ đông con..." placeholderTextColor="#adb5bd" style={oGhiChu} multiline />
      <KhungChupAnh anh={anhCho} setAnh={setAnhCho} mau="#b42318" />
      <NutCuoi onHuy={onClose} onLuu={luu} chuLuu={dangLuu ? 'Đang lưu ảnh...' : `Lưu hao hụt ${soCon} con`} />
    </KhungModal>
  );
}

// ➕ Cộng thêm: chỉnh số heo con cuối của ổ (ghép thêm vào / tách bớt ra), không cần tìm mã tai ổ kia
export function ModalCongThem({ du, nai, onClose, nhung }) {
  const [huong, setHuong] = useState('THEM'); // THEM: cộng thêm vào · BOT: tách bớt ra
  const [soCon, setSoCon] = useState(1);
  const [ngay, setNgay] = useState(formatVNDate(new Date()));
  const [ghiChu, setGhiChu] = useState('');
  if (!nai) return null;
  const s = du.soConCuaO(nai);
  const them = huong === 'THEM';
  const luu = () => {
    if (!them && soCon > s.conLai) return Alert.alert('Quá số heo', `Ổ này hiện chỉ còn ${s.conLai} con.`);
    du.congThem(nai, { soCon: them ? soCon : -soCon, ghiChu, ngay: parseToDateObject(ngay) || new Date() });
    onClose();
  };
  return (
    <KhungModal nhung={nhung} tieuDe={`Cộng / Tách heo con · ${nai.maTai}`} phu={`Ổ này hiện có ${s.conLai} con`} onClose={onClose}>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {[['THEM', '+ Cộng thêm vào'], ['BOT', '− Tách bớt ra']].map(([k, t]) => (
          <TouchableOpacity key={k} onPress={() => setHuong(k)} style={{ flex: 1, paddingVertical: 10, borderRadius: 8, borderWidth: 1.5, borderColor: huong === k ? '#0b6e99' : '#dee2e6', backgroundColor: huong === k ? '#e8f4fa' : '#ffffff', alignItems: 'center' }}>
            <Text style={{ fontSize: 12.5, fontWeight: '800', color: huong === k ? '#0b6e99' : '#495057' }}>{t}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <Text style={{ fontSize: 11, color: '#868e96', marginTop: 6 }}>
        {them ? 'Ghép thêm heo con vào ổ này (từ ổ khác).' : 'Tách bớt heo con cho nái khác nuôi. Không tính là hao hụt.'}
      </Text>
      <Text style={{ fontSize: 11.5, color: '#b26a00', fontWeight: '700', marginTop: 4 }}>Cộng thêm hoặc tách bớt heo cho bầy khác.</Text>
      <Text style={nhanO}>Số con</Text>
      <SoCon value={soCon} onChange={setSoCon} max={them ? 30 : Math.max(1, s.conLai)} />
      <Text style={{ fontSize: 12.5, color: '#1f6f4a', fontWeight: '700', marginTop: 6 }}>Sau khi lưu ổ còn: {Math.max(0, s.conLai + (them ? soCon : -soCon))} con</Text>
      <View style={{ marginTop: 12 }}><ChonNgay value={ngay} onChange={setNgay} mau="#0b6e99" nhan="Ngày" /></View>
      <Text style={[nhanO, { marginTop: 0 }]}>Ghi chú (nếu có)</Text>
      <TextInput value={ghiChu} onChangeText={setGhiChu} placeholder="VD: ghép từ ổ đông con..." placeholderTextColor="#adb5bd" style={oGhiChu} multiline />
      <NutCuoi onHuy={onClose} onLuu={luu} mau="#0b6e99" chuLuu={them ? `Cộng thêm ${soCon} con` : `Tách bớt ${soCon} con`} />
    </KhungModal>
  );
}
// Tên cũ, giữ cho chỗ nào còn gọi
export const ModalGhepBay = ModalCongThem;

// Mô tả 1 dòng cộng thêm / ghép bầy (dòng cũ có mã tai ổ kia)
export const chuGhep = (x) => x.voiMaTai
  ? (x.soCon > 0 ? `+${x.soCon} con ← ${x.voiMaTai}` : `${x.soCon} con → ${x.voiMaTai}`)
  : (x.soCon > 0 ? `+${x.soCon} con · cộng thêm` : `${x.soCon} con · tách bớt`);

// Chi tiết hao hụt + ghép bầy của 1 ổ (xóa dòng nhập nhầm)
export function ModalChiTietHao({ du, nai, onClose, nhung }) {
  if (!nai) return null;
  const s = du.soConCuaO(nai);
  const hoiXoa = (tieuDe, lam) => Alert.alert(tieuDe, 'Xóa dòng này? Số heo con của ổ sẽ được tính lại.', [
    { text: 'Không', style: 'cancel' }, { text: 'Xóa', style: 'destructive', onPress: lam },
  ]);
  return (
    <KhungModal nhung={nhung} tieuDe={`Heo con ổ ${nai.maTai}`} phu={`Chọn nuôi ${s.chonNuoi} · Hao ${s.hao} · Cộng ${s.ghep > 0 ? '+' : ''}${s.ghep} · Còn ${s.conLai}`} onClose={onClose}>
      {s.dsHao.length > 0 && <Text style={[nhanO, { marginTop: 4 }]}>HAO HỤT</Text>}
      {s.dsHao.map((x) => (
        <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#f1f3ef', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 13.5, fontWeight: '800', color: '#b42318' }}>−{x.soCon} con · {x.lyDo}</Text>
            <Text style={{ fontSize: 11, color: '#5b625e' }}>{x.ngay}{x.nguoi ? ` · ${x.nguoi}` : ''}{x.ghiChu ? ` · ${x.ghiChu}` : ''}</Text>
            <HangAnh anh={x.anh} co={36} />
          </View>
          <TouchableOpacity onPress={() => hoiXoa('Xóa hao hụt?', () => du.xoaHaoHut(nai, x.id))} style={{ paddingHorizontal: 10, paddingVertical: 8 }}>
            <Text style={{ color: '#b42318', fontWeight: '700', fontSize: 12 }}>Xóa</Text>
          </TouchableOpacity>
        </View>
      ))}
      {s.dsGhep.length > 0 && <Text style={nhanO}>CỘNG THÊM / TÁCH BỚT</Text>}
      {s.dsGhep.map((x) => (
        <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#f1f3ef', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 13.5, fontWeight: '800', color: '#0b6e99' }}>{chuGhep(x)}</Text>
            <Text style={{ fontSize: 11, color: '#5b625e' }}>{x.ngay}{x.nguoi ? ` · ${x.nguoi}` : ''}{x.ghiChu ? ` · ${x.ghiChu}` : ''}</Text>
          </View>
          <TouchableOpacity onPress={() => hoiXoa('Xóa dòng cộng thêm?', () => du.xoaGhep(nai, x.id))} style={{ paddingHorizontal: 10, paddingVertical: 8 }}>
            <Text style={{ color: '#b42318', fontWeight: '700', fontSize: 12 }}>Xóa</Text>
          </TouchableOpacity>
        </View>
      ))}
      <TouchableOpacity onPress={onClose} style={{ marginTop: 14, paddingVertical: 11, borderRadius: 8, backgroundColor: '#f1f3f5', alignItems: 'center' }}>
        <Text style={{ fontWeight: 'bold', color: '#495057' }}>Đóng</Text>
      </TouchableOpacity>
    </KhungModal>
  );
}