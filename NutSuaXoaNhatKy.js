// ========================================================
// ✏️🗑 NÚT SỬA / XÓA CHO NHẬT KÝ TOÀN BỘ Ô CHUỒNG
// - Quân số: sửa số con + ngày + ghi chú (giữ nguyên dấu +/−). Đổi ngày thì tự tính lại tuần tuổi lúc ghi
//   để tuổi heo HIỆN TẠI không đổi (heo không bị trẻ lại / già đi chỉ vì sửa ngày ghi sổ)
// - Cám: sửa số bao + ghi chú
// - Luân chuyển gồm 2 dòng đi cặp (trừ ô đi, cộng ô đến) nên sửa/xóa 2 dòng cùng lúc
// Quyền: chủ trại mọi dòng; kỹ thuật dòng của mình trong 24 giờ; công nhân không có nút.
// ========================================================
import React, { useState } from 'react';
import { View, TouchableOpacity, Modal, Alert, ActivityIndicator, KeyboardAvoidingView, Platform } from 'react-native';
import { Text, TextInput } from './ChuCoDinh'; // 🔠 Text / TextInput có chỉnh cỡ chữ theo Cài đặt
import { suaDong, xoaDong, suaNhieuDong, xoaNhieuDong, tenChuongHien } from './chuongThitService';
import { xoaAnhTrenKho, KhungSuaAnh, coDoiAnh, chotAnhSauSua } from './AnhChup';
import { duocSuaXoa, chanNeuKhongDuQuyen } from './nguoiNhap';
import OKg, { docKg } from './OKg'; // ⚖️ sửa tổng kg khi bán / nhập heo mua ngoài
import ChonNgay from './ChonNgay';
import { tuoiDongChuong, thuDoiChoXep, chuTuanAm } from './SoHeoThit';

// 🛡 CHỐNG Ô CHUỒNG BỊ ÂM: xóa / sửa 1 dòng nhập mà heo của dòng đó đã bán / chuyển đi
// thì ô sẽ âm (VD nhập 100, bán 50, xóa dòng nhập -> ô còn −50, app hiện 0 và nuốt mất heo xếp vào sau).
const SK_KHONG_PHAI_HEO = ['VAO_CAM', 'TIEM_VACCINE', 'DON_CHUONG', 'DOI_CHIEU'];
const tongHeoO = (ds, khu, chuong) => ds
  .filter((d) => d && String(d.tenKhu || '').trim() === khu && String(d.tenChuong || '').trim() === chuong && !SK_KHONG_PHAI_HEO.includes(d.suKienHeoThit))
  .reduce((a, d) => a + (Number(d.soCon) || 0), 0);
// thayDoi: { id: soConMoi } ; soConMoi = null nghĩa là xóa dòng. Trả về các ô sẽ bị âm sau khi đổi.
const oSeBiAm = (ds, thayDoi) => {
  const tatCa = Array.isArray(ds) ? ds : [];
  const sau = tatCa.filter((d) => d && thayDoi[d.id] !== null).map((d) => (d && Object.prototype.hasOwnProperty.call(thayDoi, d.id) ? { ...d, soCon: thayDoi[d.id] } : d));
  const cacO = {};
  tatCa.filter((d) => d && Object.prototype.hasOwnProperty.call(thayDoi, d.id)).forEach((d) => {
    const khu = String(d.tenKhu || '').trim(); const chuong = String(d.tenChuong || '').trim();
    if (khu === 'CHO_XEP') return; // Ô chưa xếp còn có heo cai sữa từ nái, không tính ở đây
    cacO[`${khu}|${chuong}`] = { khu, chuong };
  });
  return Object.values(cacO)
    .map((o) => ({ ...o, truoc: tongHeoO(tatCa, o.khu, o.chuong), sau: tongHeoO(sau, o.khu, o.chuong) }))
    .filter((o) => o.sau < 0 && o.sau < o.truoc);
};
// Ô heo chưa sắp xếp chuồng: áp thay đổi vào sổ rồi tính lại báo cáo xem tuần nào bị âm
const choXepSeBiAm = (ds, thayDoi) => {
  const tatCa = Array.isArray(ds) ? ds : [];
  const sau = tatCa.filter((d) => d && thayDoi[d.id] !== null).map((d) => (d && Object.prototype.hasOwnProperty.call(thayDoi, d.id) ? { ...d, soCon: thayDoi[d.id] } : d));
  return thuDoiChoXep({ danhSachChuongThit: sau });
};
const baoChoXepAm = (am, laXoa) => Alert.alert(
  laXoa ? 'Không xóa được dòng này' : 'Không sửa được số này',
  `${laXoa ? 'Xóa' : 'Sửa'} dòng này sẽ làm Ô heo chưa sắp xếp chuồng bị âm ${chuTuanAm(am)}, vì số heo đó đã được xếp xuống ô chuồng hoặc đã bán.\n\nHãy xóa (hoặc sửa) các dòng xếp chuồng / bán / hao hụt phía sau trước.`
);
const baoBiAm = (cacO, laXoa) => {
  const o = cacO[0];
  Alert.alert(
    laXoa ? 'Không xóa được dòng này' : 'Không sửa được số này',
    `${tenChuongHien(o.chuong)} hiện còn ${Math.max(0, o.truoc)} con. ${laXoa ? 'Xóa' : 'Sửa'} dòng này sẽ làm ô bị âm ${Math.abs(o.sau)} con, vì một phần heo của dòng này đã được bán / chuyển / hao hụt.\n\nHãy xóa (hoặc sửa) các dòng bán, chuyển, hao hụt phía sau trước, rồi mới ${laXoa ? 'xóa' : 'sửa'} dòng này.`
  );
};

// Tuần tuổi cần ghi khi đổi ngày, để hôm nay heo vẫn đúng tuổi như trước khi sửa
const tuanKhiDoiNgay = (dong, ngayMoi) => {
  if (!dong || !(Number(dong.tuanTuoi) > 0)) return Number(dong && dong.tuanTuoi) || 0;
  const tuoiNay = tuoiDongChuong(dong);
  const daQua = tuoiDongChuong({ tuanTuoi: 100, ngayNhapChuong: ngayMoi }) - 100; // số tuần từ ngày mới tới nay
  return tuoiNay - daQua;
};

// Tìm dòng đi cặp của 1 dòng luân chuyển: số con đối nhau, khác ô chuồng, được ghi cùng lúc
// (2 dòng luân chuyển được tạo liền nhau nên mã id CT_<thời điểm>_ cách nhau rất ít)
// Dòng luân chuyển: có nhãn LUAN_CHUYEN, hoặc dữ liệu cũ có ghi chú mang dấu 🚚
export const laDongLuanChuyen = (d) => !!d && (d.suKienHeoThit === 'LUAN_CHUYEN' || String(d.ghiChu || '').includes('🚚'));
const thoiDiemTaoId = (id) => { const m = String(id || '').match(/^CT_(\d+)_/); return m ? Number(m[1]) : null; };
// Ưu tiên mã chung maLuanChuyen (luân chuyển từ bản mới); dữ liệu cũ chưa có mã thì đoán như trước.
export const timDongCap = (log, tatCa) => {
  if (!laDongLuanChuyen(log)) return null;
  if (log.maLuanChuyen) {
    return (Array.isArray(tatCa) ? tatCa : []).find((d) => d && d.id !== log.id && d.maLuanChuyen === log.maLuanChuyen) || null;
  }
  const t = thoiDiemTaoId(log.id);
  const ung = (Array.isArray(tatCa) ? tatCa : []).filter((d) =>
    d && d.id !== log.id && laDongLuanChuyen(d)
    && Number(d.soCon) === -Number(log.soCon)
    && `${d.tenKhu}_${d.tenChuong}` !== `${log.tenKhu}_${log.tenChuong}`);
  if (t === null) return ung.find((d) => String(d.ngayNhapChuong) === String(log.ngayNhapChuong)) || null;
  return ung
    .map((d) => ({ d, lech: Math.abs((thoiDiemTaoId(d.id) ?? Infinity) - t) }))
    .filter((x) => x.lech <= 10000)
    .sort((a, b) => a.lech - b.lech)[0]?.d || null;
};

export default function NutSuaXoaNhatKy({ log, loai = 'QUAN_SO', danhSachChuongThit, setDanhSachChuongThit, setDongBoStatus }) {
  const [moSua, setMoSua] = useState(false);
  const [so, setSo] = useState('');
  const [ghiChu, setGhiChu] = useState('');
  const [kg, setKg] = useState('');
  const [ngay, setNgay] = useState('');
  const [dangLuu, setDangLuu] = useState(false);
  const [anhCu, setAnhCu] = useState([]);   // 📷 ảnh đã lưu còn giữ
  const [anhMoi, setAnhMoi] = useState([]); // 📷 ảnh chụp thêm
  const [dau, setDau] = useState(1); // dòng điều chỉnh sổ: +1 cộng / -1 trừ

  if (!log || !log.id || !duocSuaXoa(log)) return null;
  if (log.suKienHeoThit === 'TAO_CHUONG') return null; // dòng tạo ô chuồng: không sửa / xóa ở đây

  const laCam = loai === 'CAM';
  const truongVatTu = log.suKienHeoThit === 'TIEM_VACCINE' ? 'soLieuVaccine' : 'soBaoCam'; // dòng chích thuốc lưu số liều ở soLieuVaccine
  const laLuanChuyen = laDongLuanChuyen(log);
  const dongCap = laLuanChuyen ? timDongCap(log, danhSachChuongThit) : null;
  // Dòng có kg: bán heo, hoặc nhập heo mua ngoài (không phải heo từ Chờ xếp)
  // ⚖️ Dòng 'Điều chỉnh sổ' (đưa số âm về 0): cho khách tự sửa / xóa theo ý, kể cả đổi cộng ↔ trừ, không chặn âm
  const laDieuChinh = log.suKienHeoThit === 'DIEU_CHINH';
  const laMocLua = log.suKienHeoThit === 'LUA_MOI';
  const coAnh = log.suKienHeoThit === 'HAO_HUT' || (Array.isArray(log.anh) && log.anh.length > 0); // 📷 dòng hao hụt / dòng đã có ảnh // 🏁 mốc lứa mới (0 con): chỉ cho xóa
  const coKg = !laCam && (log.suKienHeoThit === 'BAN_HEO' || (log.suKienHeoThit === 'NHAP_HEO' && log.nguon !== 'CHO_XEP' && Number(log.soCon) > 0));

  const capNhatState = (ham) => { if (typeof setDanhSachChuongThit === 'function') setDanhSachChuongThit((prev) => ham(Array.isArray(prev) ? prev : [])); };

  const moForm = () => {
    if (chanNeuKhongDuQuyen('sua', log)) return;
    setSo(String(Math.abs(Number(laCam ? log[truongVatTu] : log.soCon) || 0)));
    setGhiChu(log.ghiChu || '');
    setKg(Number(log.tongKg) > 0 ? String(log.tongKg) : '');
    setNgay(String(log.ngayNhapChuong || ''));
    setDau(Number(log.soCon) < 0 ? -1 : 1);
    setAnhCu(Array.isArray(log.anh) ? log.anh : []); setAnhMoi([]);
    setMoSua(true);
  };

  const luu = async () => {
    const n = parseFloat(String(so).replace(',', '.')) || 0;
    if (n <= 0) return Alert.alert('Thông báo', laCam ? (truongVatTu === 'soLieuVaccine' ? 'Số liều phải lớn hơn 0.' : 'Số bao cám phải lớn hơn 0.') : 'Số con phải lớn hơn 0.');
    // 📅 Đổi ngày: tự tính lại tuần tuổi lúc ghi (heo hôm nay vẫn đúng tuổi)
    const doiNgay = !!ngay && ngay !== String(log.ngayNhapChuong || '');
    const tuanMoi = doiNgay && !laCam ? tuanKhiDoiNgay(log, ngay) : Number(log.tuanTuoi) || 0;
    if (doiNgay && !laCam && Number(log.tuanTuoi) > 0 && tuanMoi < 1) return Alert.alert('Thông báo', 'Ngày chọn lùi quá xa so với tuổi của heo này.');
    const theoNgay = doiNgay ? { ngayNhapChuong: ngay, ...(!laCam && Number(log.tuanTuoi) > 0 ? { tuanTuoi: tuanMoi } : {}) } : {};
    const soMoi = laDieuChinh ? dau * n : (Number(log.soCon) < 0 ? -n : n);
    if (!laCam && !laDieuChinh) {
      const doi = { [log.id]: soMoi };
      if (dongCap) doi[dongCap.id] = Number(dongCap.soCon) < 0 ? -n : n;
      const am = oSeBiAm(danhSachChuongThit, doi);
      if (am.length) return baoBiAm(am, false);
      const amCho = choXepSeBiAm(danhSachChuongThit, doi);
      if (amCho.length) return baoChoXepAm(amCho, false);
    }
    setDangLuu(true);
    if (typeof setDongBoStatus === 'function') setDongBoStatus('⏳ Đang sửa nhật ký...');
    try {
      const thayDoi = laCam
        ? { [truongVatTu]: n, ghiChu, ...theoNgay }
        : { soCon: soMoi, ghiChu, ...(coKg ? { tongKg: docKg(kg) } : {}), ...theoNgay };
      // 📷 Ảnh: gửi ảnh chụp thêm + xóa ảnh bị bỏ. Mạng lỗi -> vẫn lưu phần sửa, giữ nguyên ảnh cũ
      let loiAnh = false;
      if (coAnh && coDoiAnh(log.anh, anhCu, anhMoi)) {
        try { thayDoi.anh = await chotAnhSauSua({ anhGoc: log.anh, anhCuGiuLai: anhCu, anhMoi, loai: 'hao_heo_thit' }); }
        catch (e) { loiAnh = true; }
      }
      const thayDoiCap = dongCap ? {
        soCon: Number(dongCap.soCon) < 0 ? -n : n,
        // Luân chuyển: 2 dòng luôn cùng ngày
        ...(doiNgay ? { ngayNhapChuong: ngay, ...(Number(dongCap.tuanTuoi) > 0 ? { tuanTuoi: tuanKhiDoiNgay(dongCap, ngay) } : {}) } : {}),
      } : null;
      // Cặp luân chuyển: sửa 2 dòng trong 1 lần ghi -> hoặc cả 2 cùng đổi, hoặc không dòng nào (không bao giờ lệch)
      if (dongCap) await suaNhieuDong([{ id: log.id, thayDoi }, { id: dongCap.id, thayDoi: thayDoiCap }]);
      else await suaDong(log.id, thayDoi);
      capNhatState((ds) => ds.map((d) => (d.id === log.id ? { ...d, ...thayDoi } : (dongCap && d.id === dongCap.id ? { ...d, ...thayDoiCap } : d))));
      setDangLuu(false);
      if (typeof setDongBoStatus === 'function') setDongBoStatus('✅ Đã sửa nhật ký');
      setMoSua(false);
      if (loiAnh) setTimeout(() => Alert.alert('Chưa gửi được ảnh', 'Sửa đổi đã lưu, nhưng ảnh chụp thêm chưa gửi lên được (mạng yếu). Ảnh cũ vẫn giữ nguyên.'), 600);
    } catch (e) {
      setDangLuu(false);
      Alert.alert('Lỗi', 'Không sửa được, vui lòng kiểm tra mạng và thử lại.');
    }
  };

  const xoa = () => {
    if (chanNeuKhongDuQuyen('xoa', log)) return;
    if (!laCam && !laDieuChinh && !laMocLua) {
      const xoaDi = dongCap ? { [log.id]: null, [dongCap.id]: null } : { [log.id]: null };
      const am = oSeBiAm(danhSachChuongThit, xoaDi);
      if (am.length) return baoBiAm(am, true);
      const amCho = choXepSeBiAm(danhSachChuongThit, xoaDi);
      if (amCho.length) return baoChoXepAm(amCho, true);
    }
    Alert.alert(
      'Xóa dòng nhật ký',
      laMocLua
        ? 'Xóa mốc lứa mới này? Lịch sử heo và cám thuốc sẽ gộp lại vào lứa trước. Số heo không thay đổi.'
        : laDieuChinh
        ? 'Đây là dòng điều chỉnh sổ. Xóa thì số heo trở lại như trước khi điều chỉnh (có thể bị âm lại).'
        : dongCap
        ? `Đây là dòng luân chuyển. Xóa sẽ xóa cả 2 dòng (${log.tenChuong} và ${dongCap.tenChuong}) để số heo 2 ô chuồng không bị lệch.`
        : (laLuanChuyen
          ? 'Không tìm thấy dòng đi cặp ở ô chuồng bên kia (dữ liệu cũ). Xóa dòng này thì số heo ô bên kia sẽ không đổi theo — hãy kiểm tra lại ô đó sau khi xóa.'
          : 'Xóa dòng này? Số liệu ô chuồng và báo cáo sẽ tính lại.'),
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Xóa', style: 'destructive', onPress: async () => {
            if (typeof setDongBoStatus === 'function') setDongBoStatus('⏳ Đang xóa...');
            try {
              // Cặp luân chuyển: xóa 2 dòng trong 1 lần ghi -> hoặc cả 2 cùng mất, hoặc không dòng nào
              if (dongCap) await xoaNhieuDong([log.id, dongCap.id]);
              else await xoaDong(log.id);
              xoaAnhTrenKho(log.anh); // 📷 xóa luôn ảnh chụp kèm (nếu có), lỗi bỏ qua
              capNhatState((ds) => ds.filter((d) => d.id !== log.id && (!dongCap || d.id !== dongCap.id)));
              if (typeof setDongBoStatus === 'function') setDongBoStatus('✅ Đã xóa');
            } catch (e) {
              Alert.alert('Lỗi', 'Không xóa được, vui lòng kiểm tra mạng và thử lại.');
            }
          },
        },
      ]
    );
  };

  return (
    <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 6, marginTop: 6 }}>
      {!laMocLua && <TouchableOpacity onPress={moForm} style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 5, backgroundColor: '#fff8e1', borderWidth: 1, borderColor: '#ffe082' }}>
        <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#b58100' }}>✏️ Sửa</Text>
      </TouchableOpacity>}
      <TouchableOpacity onPress={xoa} style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 5, backgroundColor: '#fff5f5', borderWidth: 1, borderColor: '#fecaca' }}>
        <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#dc3545' }}>🗑 Xóa</Text>
      </TouchableOpacity>

      <Modal visible={moSua} transparent animationType="fade" onRequestClose={() => setMoSua(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: 18 }}>
          <View style={{ backgroundColor: '#ffffff', borderRadius: 14, padding: 16 }}>
            <Text style={{ fontSize: 16, fontWeight: '900', color: '#1a1f23', marginBottom: 2 }}>Sửa nhật ký</Text>
            <Text style={{ fontSize: 11.5, color: '#8a929a', marginBottom: 12 }}>
              {String(log.tenKhu || '').trim() === 'CHO_XEP' ? `Ô heo chưa sắp xếp chuồng · ${log.ngayNhapChuong}` : `${log.tenKhu} - ${tenChuongHien(log.tenChuong)} · ${log.ngayNhapChuong}`}{!laCam ? ` · ${log.tuanTuoi} tuần` : ''}
              {dongCap ? `\nDòng luân chuyển: ô ${dongCap.tenChuong} sẽ được sửa cùng.` : ''}
            </Text>

            {laDieuChinh && (
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
                {[{ v: 1, ten: '＋ Cộng thêm heo', mau: '#1e7e34', nen: '#e8f5e9' }, { v: -1, ten: '− Trừ bớt heo', mau: '#c82333', nen: '#fdecea' }].map((x) => (
                  <TouchableOpacity key={x.v} onPress={() => setDau(x.v)} activeOpacity={0.7}
                    style={{ flex: 1, paddingVertical: 9, borderRadius: 10, alignItems: 'center', borderWidth: 1.5, borderColor: dau === x.v ? x.mau : '#dee2e6', backgroundColor: dau === x.v ? x.nen : '#ffffff' }}>
                    <Text style={{ fontSize: 13, fontWeight: '800', color: dau === x.v ? x.mau : '#8a929a' }}>{x.ten}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
            <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#495057', marginBottom: 4 }}>
              {laDieuChinh ? 'Số con điều chỉnh:' : laCam ? (truongVatTu === 'soLieuVaccine' ? 'Số liều thuốc:' : 'Số bao cám:') : (Number(log.soCon) < 0 ? 'Số con (xuất / giảm):' : 'Số con (nhập / tăng):')}
            </Text>
            <TextInput value={so} onChangeText={(t) => setSo(t.replace(/[^0-9.,]/g, ''))} keyboardType="decimal-pad"
              style={{ height: 44, borderWidth: 1.5, borderColor: '#ced4da', borderRadius: 10, textAlign: 'center', fontSize: 16, fontWeight: '800', color: '#111111', marginBottom: 12 }} />

            {coKg && <OKg value={kg} onChange={setKg} soCon={so} nhan={log.suKienHeoThit === 'BAN_HEO' ? 'Tổng trọng lượng bán (kg)' : 'Tổng trọng lượng heo nhập (kg)'} />}

            <View style={{ marginBottom: 12 }}>
              <ChonNgay value={ngay} onChange={setNgay} nhan={dongCap ? 'Ngày (2 dòng luân chuyển đổi cùng):' : 'Ngày:'} />
              {!laCam && ngay && ngay !== String(log.ngayNhapChuong || '') && Number(log.tuanTuoi) > 0 ? (
                <Text style={{ fontSize: 11, color: '#8a929a', marginTop: 4 }}>Tuần tuổi được tính lại theo ngày mới, heo hiện tại vẫn đúng tuổi.</Text>
              ) : null}
            </View>

            <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#495057', marginBottom: 4 }}>Ghi chú:</Text>
            <TextInput value={ghiChu} onChangeText={setGhiChu} multiline
              style={{ minHeight: 44, borderWidth: 1, borderColor: '#ced4da', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, fontSize: 13, color: '#111111', marginBottom: coAnh ? 4 : 14 }} />
            {coAnh && <View style={{ marginBottom: 12 }}><KhungSuaAnh anhCu={anhCu} setAnhCu={setAnhCu} anhMoi={anhMoi} setAnhMoi={setAnhMoi} mau="#dc3545" /></View>}

            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity onPress={() => setMoSua(false)} disabled={dangLuu}
                style={{ flex: 1, paddingVertical: 12, borderRadius: 10, alignItems: 'center', backgroundColor: '#f1f3f5' }}>
                <Text style={{ fontSize: 14, fontWeight: 'bold', color: '#495057' }}>Hủy</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={luu} disabled={dangLuu}
                style={{ flex: 1.4, paddingVertical: 12, borderRadius: 10, alignItems: 'center', backgroundColor: '#b58100', flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
                {dangLuu && <ActivityIndicator size="small" color="#ffffff" />}
                <Text style={{ fontSize: 14, fontWeight: 'bold', color: '#ffffff' }}>LƯU</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}