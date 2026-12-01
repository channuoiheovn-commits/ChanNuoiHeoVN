// ========================================================
// 🐷 VIỆC CHUỒNG ĐẺ — bảng tick việc cho nái đang nuôi con
// Hàng  = mỗi nái đang nuôi con (sự kiện sinh sản mới nhất là Đẻ), gom nhóm theo TUẦN ĐẺ.
// Cột   = các mốc "sau đẻ" khách đã tạo trong Lịch Vắc-xin (việc cùng ngày gộp 1 cột).
// Ô     = ✓ đã làm · viền cam: tới hạn (ngày chuẩn → +2 ngày) · đỏ "!": quá hạn · xám: chưa tới.
//         Chạm ô để tick / bỏ tick (tick TRƯỚC lịch cũng được). Chạm tên cột = xong cả cột.
//
// Lưu ở Firestore: collection Viec_Chuong_De — MỖI Ổ ĐẺ 1 DOCUMENT
//   { userEmail, maTai, ngayDe, daLam: { <id cấu hình>: { ten, ngay, nguoi } }, ...dấu người nhập }
// Không đụng Du_Lieu_Goc -> trạng thái nái, báo cáo, đánh giá nái không bị ảnh hưởng.
// ========================================================
import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Alert, Dimensions, Modal } from 'react-native';
import { collection, doc, query, where, onSnapshot, writeBatch, deleteField, serverTimestamp, documentId, deleteDoc } from 'firebase/firestore';
import { db } from './FirebaseConfig';
import DateTimePickerModal from 'react-native-modal-datetime-picker';
import { dauTao } from './nguoiNhap';

export const TEN_COLLECTION_VIEC_CHUONG_DE = 'Viec_Chuong_De';
const NGAY = 86400000;
const TRE_TOI_DA = 2;      // tới hạn: từ ngày chuẩn tới +2 ngày, sau đó là quá hạn
const NHAC_QUA_HAN = 7;    // quá hạn chỉ nhắc (đỏ) tới 7 ngày; trễ hơn = 'bỏ sót' (viền đỏ nhạt, không nhắc nữa)
const TUOI_TOI_DA = 60;    // ổ quá 60 ngày mà chưa nhập Cai sữa thì thôi không hiện

const chuan = (v) => String(v || '').trim().normalize('NFC').toUpperCase();
const hai = (n) => String(n).padStart(2, '0');
const ngayVN = (d) => `${hai(d.getDate())}/${hai(d.getMonth() + 1)}/${d.getFullYear()}`;
const ngayNgan = (d) => `${hai(d.getDate())}/${hai(d.getMonth() + 1)}`;
const dauTuan = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); const t = (x.getDay() + 6) % 7; x.setDate(x.getDate() - t); return x; };
const laSuKienChinh = (sk) => ['PHỐI', 'ĐẺ', 'CAI SỮA', 'LỐC', 'THẢI', 'CHỜ PHỐI'].includes(sk) || sk.startsWith('SẢY');
// 🔑 Mỗi ổ = mã riêng của dòng ĐẺ trong nhật ký (không đổi khi sửa ngày / sửa mã tai)
export const maDoc = (idSuKienDe) => `DE_${String(idSuKienDe || '').trim()}`;
// Xóa hẳn dòng Đẻ trong nhật ký -> xóa luôn việc chuồng đẻ của lứa đó (App gọi)
export const xoaViecCuaLuaDe = (idSuKienDe) => {
  if (!idSuKienDe) return Promise.resolve();
  return deleteDoc(doc(db, TEN_COLLECTION_VIEC_CHUONG_DE, maDoc(idSuKienDe))).catch((e) => console.log('Không xóa được việc chuồng đẻ:', e && e.code));
};

// Các cột: lịch "sau đẻ" gom theo số ngày
export const layCotSauDe = (cauHinh) => {
  const theoNgay = {};
  (Array.isArray(cauHinh) ? cauHinh : []).forEach((vx) => {
    if (!vx || !vx.id) return;
    const loai = String(vx.loaiHanhDong || vx.loaiMoc || '').toUpperCase();
    if (!(loai.includes('SAU_NGAY_DE') || loai.includes('SAU_DE'))) return;
    const d = parseInt(vx.soNgay, 10);
    if (isNaN(d) || d < 0 || d > TUOI_TOI_DA) return;
    (theoNgay[d] = theoNgay[d] || []).push({ id: String(vx.id), ten: String(vx.tenNhiemVu || vx.tenVacXin || '---').trim() });
  });
  return Object.keys(theoNgay).map(Number).sort((a, b) => a - b).map((d) => ({
    ngay: d, viec: theoNgay[d], ten: theoNgay[d].map((v) => v.ten).join(' + '),
  }));
};

// Nái đang nuôi con: sự kiện sinh sản mới nhất là Đẻ
export const layNaiDangNuoiCon = (danhSachLichSu, parseToDateObject, homNay) => {
  const moiNhat = {};
  (Array.isArray(danhSachLichSu) ? danhSachLichSu : []).forEach((e) => {
    if (!e || !e.maTai || e.actionType === 'delete' || e.syncStatus === 'delete') return;
    const sk = chuan(e.suKien);
    if (!laSuKienChinh(sk)) return;
    const d = parseToDateObject(e.ngay);
    if (!d) return;
    const ma = chuan(e.maTai);
    const cu = moiNhat[ma];
    if (!cu || d > cu.d || (+d === +cu.d && String(e.id || '') > String(cu.id || ''))) moiNhat[ma] = { d, sk, id: e.id, maTai: String(e.maTai).trim(), chonNuoi: Number(e.chonNuoi) || Number(e.soHeo) || 0 };
  });
  return Object.values(moiNhat)
    .filter((x) => x.sk === 'ĐẺ')
    .map((x) => ({ idDe: String(x.id || ''), chonNuoi: x.chonNuoi || 0, maTai: x.maTai, ngayDe: new Date(new Date(x.d).setHours(0, 0, 0, 0)), tuoi: Math.floor((homNay - new Date(x.d).setHours(0, 0, 0, 0)) / NGAY) }))
    .filter((x) => x.idDe)
    .filter((x) => x.tuoi >= 0 && x.tuoi <= TUOI_TOI_DA)
    .sort((a, b) => a.tuoi - b.tuoi);
};

// 🪝 Dùng 1 lần ở tab cha: 1 kênh lắng nghe, chia cho thẻ từng ổ + bảng toàn chuồng
export function useViecChuongDe({ danhSachLichSu, cauHinhVacXin, userEmail, parseToDateObject }) {
  const [soCai, setSoCai] = useState({}); // id document -> data
  const email = String(userEmail || '').toLowerCase().trim();

  const homNay = useMemo(() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); }, []);
  const cot = useMemo(() => layCotSauDe(cauHinhVacXin), [cauHinhVacXin]);
  const dsNai = useMemo(() => layNaiDangNuoiCon(danhSachLichSu, parseToDateObject, homNay), [danhSachLichSu, homNay]);

  // 📡 Chỉ lắng nghe các ổ ĐANG NUÔI CON (≤ 60 ngày), đọc thẳng theo mã ổ, 30 mã mỗi lượt.
  //    Lịch sử lứa cũ KHÔNG tải ở đây (chỉ tải khi mở chi tiết nái) -> trại lớn, nhiều năm vẫn nhẹ.
  const chuoiMa = dsNai.map((n) => maDoc(n.idDe)).sort().join('|');
  useEffect(() => {
    if (!email || !chuoiMa) { setSoCai({}); return undefined; }
    const ma = chuoiMa.split('|');
    const cacPhan = {};
    const huy = [];
    for (let i = 0; i < ma.length; i += 30) {
      const phan = ma.slice(i, i + 30);
      const q = query(collection(db, TEN_COLLECTION_VIEC_CHUONG_DE), where(documentId(), 'in', phan));
      huy.push(onSnapshot(q, (snap) => {
        const m = {};
        snap.docs.forEach((d) => { m[d.id] = d.data(); });
        cacPhan[i] = m;
        setSoCai(Object.assign({}, ...Object.values(cacPhan)));
      }, (err) => console.log('❌ Lỗi lắng nghe Viec_Chuong_De:', err && err.code)));
    }
    return () => huy.forEach((f) => f());
  }, [email, chuoiMa]);

  const trangThai = (nai, c) => {
    const daLam = (soCai[maDoc(nai.idDe)] || {}).daLam || {};
    if (c.viec.every((v) => daLam[v.id] && !daLam[v.id].huy)) return 'xong';
    if (nai.tuoi < c.ngay) return 'chua';
    if (nai.tuoi <= c.ngay + TRE_TOI_DA) return 'homNay';
    if (nai.tuoi <= c.ngay + NHAC_QUA_HAN) return 'tre';
    return 'sot';
  };

  // ✍️ Ghi / bỏ tick: nhiều ô một lần gửi (writeBatch)
  const ghi = (cacO, danhDau, ngayChon) => {
    if (!email || !cacO.length) return;
    const nguoi = String((dauTao() || {}).tenNguoiNhap || ''); // tên người đang thao tác
    const batch = writeBatch(db);
    const daTao = {};
    cacO.forEach(({ nai, c }) => {
      if (!nai.idDe) return;
      const id = maDoc(nai.idDe);
      const ref = doc(db, TEN_COLLECTION_VIEC_CHUONG_DE, id);
      const cu = (soCai[id] || {}).daLam || {};
      if (danhDau) {
        const daLam = {};
        c.viec.forEach((v) => {
          const x = cu[v.id];
          // Lỡ bỏ tick rồi tick lại trong vòng 24 giờ -> GIỮ ngày làm + người làm cũ, không đổi thành ngày mới
          if (ngayChon) daLam[v.id] = { ten: v.ten, ngay: ngayVN(ngayChon), nguoi, luc: serverTimestamp(), huy: false, chonNgay: true };
          else if (x && x.huy && x.huyMs && Date.now() - x.huyMs < NGAY) daLam[v.id] = { ...x, huy: false };
          else if (x && !x.huy) daLam[v.id] = x; // đang tick sẵn: giữ nguyên
          else daLam[v.id] = { ten: v.ten, ngay: ngayVN(new Date()), nguoi, luc: serverTimestamp(), huy: false };
        });
        const coSan = !!soCai[id] || daTao[id];
        // Lưu CẢ userEmail (khớp cách app đang đọc) LẪN maTrai (siết quy tắc bảo mật sau này)
        const dau = coSan ? {} : dauTao();
        batch.set(ref, {
          userEmail: email, maSuKienDe: nai.idDe, maTai: nai.maTai,
          ngayDe: ngayVN(new Date(nai.ngayDe)), ngayDeMs: new Date(nai.ngayDe).getTime(),
          daLam, ...dau, ...(dau.maTrai || coSan ? {} : { maTrai: String(dau.maTrai || '') }),
        }, { merge: true });
        daTao[id] = true;
      } else {
        // Bỏ tick: KHÔNG xóa, chỉ đánh dấu hủy (giữ ngày làm cũ để lỡ tay tick lại thì lấy lại đúng ngày)
        const bo = {};
        c.viec.forEach((v) => { if (cu[v.id]) bo[`daLam.${v.id}`] = { ...cu[v.id], huy: true, huyMs: Date.now(), nguoiHuy: nguoi }; });
        if (Object.keys(bo).length) batch.update(ref, bo);
      }
    });
    batch.commit().catch((e) => Alert.alert('Chưa lưu được', 'Thao tác chưa lưu lên máy chủ, vui lòng thử lại.\n\n' + String((e && (e.code || e.message)) || '')));
  };

  // Nái của 1 thẻ -> ổ đang nuôi con của mã tai đó (lấy từ dòng Đẻ mới nhất)
  const theoMaTai = useMemo(() => { const m = {}; dsNai.forEach((n) => { m[chuan(n.maTai)] = n; }); return m; }, [dsNai]);
  const naiTuThe = (maTai) => theoMaTai[chuan(maTai)] || null;

  // ================= 🐖 HAO HỤT & GHÉP BẦY HEO CON THEO MẸ =================
  // Lưu trong chính dòng ổ: haoHut { id: {ngay, soCon, lyDo, ghiChu, nguoi} }
  //                          ghepBay { id: {ngay, soCon (+ nhận / − chuyển đi), voiMaTai, voiIdDe, ghiChu, nguoi} }
  const dauDong = (nai) => {
    const id = maDoc(nai.idDe);
    return {
      id, ref: doc(db, TEN_COLLECTION_VIEC_CHUONG_DE, id),
      goc: {
        userEmail: email, maSuKienDe: nai.idDe, maTai: nai.maTai,
        ngayDe: ngayVN(new Date(nai.ngayDe)), ngayDeMs: new Date(nai.ngayDe).getTime(),
        ...(soCai[id] ? {} : dauTao()),
      },
    };
  };
  const baoLoi = (e) => Alert.alert('Chưa lưu được', 'Thao tác chưa lưu lên máy chủ, vui lòng thử lại.\n\n' + String((e && (e.code || e.message)) || ''));
  const tenNguoi = () => String((dauTao() || {}).tenNguoiNhap || '');

  const ghiHaoHut = (nai, { soCon, lyDo, ghiChu, ngay }) => {
    if (!email || !nai || !nai.idDe) return;
    const { ref, goc } = dauDong(nai);
    const idMoi = `H_${Date.now()}`;
    const batch = writeBatch(db);
    batch.set(ref, { ...goc, haoHut: { [idMoi]: { ngay: ngayVN(ngay || new Date()), soCon: Number(soCon) || 0, lyDo: lyDo || 'Khác', ghiChu: String(ghiChu || '').trim(), nguoi: tenNguoi(), luc: serverTimestamp() } } }, { merge: true });
    batch.commit().catch(baoLoi);
  };
  const xoaHaoHut = (nai, idHao) => {
    const batch = writeBatch(db);
    batch.update(doc(db, TEN_COLLECTION_VIEC_CHUONG_DE, maDoc(nai.idDe)), { [`haoHut.${idHao}`]: deleteField() });
    batch.commit().catch(baoLoi);
  };
  // Ghép bầy: chuyển n con từ ổ "tu" sang ổ "den" -> ghi 2 dòng cùng mã, 1 lần gửi
  const ghepBay = (tu, den, { soCon, ghiChu, ngay }) => {
    if (!email || !tu || !den || !tu.idDe || !den.idDe) return;
    const ma = `G_${Date.now()}`;
    const n = Math.abs(Number(soCon) || 0);
    const chung = { ngay: ngayVN(ngay || new Date()), ghiChu: String(ghiChu || '').trim(), nguoi: tenNguoi(), luc: serverTimestamp() };
    const a = dauDong(tu); const b = dauDong(den);
    const batch = writeBatch(db);
    batch.set(a.ref, { ...a.goc, ghepBay: { [ma]: { ...chung, soCon: -n, voiMaTai: den.maTai, voiIdDe: den.idDe } } }, { merge: true });
    batch.set(b.ref, { ...b.goc, ghepBay: { [ma]: { ...chung, soCon: n, voiMaTai: tu.maTai, voiIdDe: tu.idDe } } }, { merge: true });
    batch.commit().catch(baoLoi);
  };
  // ➕ Cộng thêm / bớt ra: chỉnh số heo con của ổ, không cần biết ổ kia (soCon + / −)
  const congThem = (nai, { soCon, ghiChu, ngay }) => {
    if (!email || !nai || !nai.idDe) return;
    const n = Number(soCon) || 0;
    if (!n) return;
    const { ref, goc } = dauDong(nai);
    const batch = writeBatch(db);
    batch.set(ref, { ...goc, ghepBay: { [`G_${Date.now()}`]: { ngay: ngayVN(ngay || new Date()), soCon: n, ghiChu: String(ghiChu || '').trim(), nguoi: tenNguoi(), luc: serverTimestamp() } } }, { merge: true });
    batch.commit().catch(baoLoi);
  };
  const xoaGhep = (nai, ma) => {
    const g = (((soCai[maDoc(nai.idDe)] || {}).ghepBay) || {})[ma];
    const batch = writeBatch(db);
    batch.update(doc(db, TEN_COLLECTION_VIEC_CHUONG_DE, maDoc(nai.idDe)), { [`ghepBay.${ma}`]: deleteField() });
    if (g && g.voiIdDe && soCai[maDoc(g.voiIdDe)]) batch.update(doc(db, TEN_COLLECTION_VIEC_CHUONG_DE, maDoc(g.voiIdDe)), { [`ghepBay.${ma}`]: deleteField() });
    batch.commit().catch(baoLoi);
  };
  // Số heo con của 1 ổ: chọn nuôi − hao hụt ± ghép bầy
  const soConCuaO = (nai) => {
    const dong = soCai[maDoc(nai.idDe)] || {};
    const dsHao = Object.entries(dong.haoHut || {}).map(([id, x]) => ({ id, ...x })).sort((a, b) => String(b.id).localeCompare(String(a.id)));
    const dsGhep = Object.entries(dong.ghepBay || {}).map(([id, x]) => ({ id, ...x })).sort((a, b) => String(b.id).localeCompare(String(a.id)));
    const hao = dsHao.reduce((t, x) => t + (Number(x.soCon) || 0), 0);
    const ghep = dsGhep.reduce((t, x) => t + (Number(x.soCon) || 0), 0);
    const theoLyDo = {};
    dsHao.forEach((x) => { theoLyDo[x.lyDo || 'Khác'] = (theoLyDo[x.lyDo || 'Khác'] || 0) + (Number(x.soCon) || 0); });
    return { chonNuoi: nai.chonNuoi || 0, hao, ghep, conLai: Math.max(0, (nai.chonNuoi || 0) - hao + ghep), dsHao, dsGhep, theoLyDo };
  };

  // 🐷 Cho báo cáo heo thịt: mỗi ổ đang nuôi con lệch bao nhiêu so với số chọn nuôi (− hao theo mẹ ± cộng / tách)
  //    khóa = id dòng Đẻ (Du_Lieu_Goc) -> theo mẹ ở tab Heo thịt khớp đúng "Còn lại" ở tab Đang Đẻ
  const dieuChinhTheoMe = useMemo(() => {
    const m = {};
    Object.values(soCai).forEach((d) => {
      if (!d || !d.maSuKienDe) return;
      const hao = Object.values(d.haoHut || {}).reduce((t, x) => t + (Number(x && x.soCon) || 0), 0);
      const ghep = Object.values(d.ghepBay || {}).reduce((t, x) => t + (Number(x && x.soCon) || 0), 0);
      if (hao || ghep) m[d.maSuKienDe] = ghep - hao;
    });
    return m;
  }, [soCai]);

  return { email, cot, dsNai, soCai, trangThai, ghi, naiTuThe, ghiHaoHut, xoaHaoHut, ghepBay, congThem, xoaGhep, soConCuaO, dieuChinhTheoMe };
}

export default function BangViecChuongDe({ du }) {
  const { email, cot, dsNai, soCai, trangThai, ghi } = du;
  const [chiCoViec, setChiCoViec] = useState(true);
  const [chonNgayCho, setChonNgayCho] = useState(null); // nhấn giữ 1 ô -> chọn ngày làm
  // Dữ liệu bảng
  const { nhom, theoCot, soViec, soO, soTre } = useMemo(() => {
    const nhomMap = {};
    const theoCot = {};
    let soO = 0, soTre = 0;
    dsNai.forEach((nai) => {
      let coViec = false;
      const o = cot.map((c) => {
        const tt = trangThai(nai, c);
        if (tt === 'homNay' || tt === 'tre') {
          coViec = true;
          (theoCot[c.ngay] = theoCot[c.ngay] || []).push({ nai, c });
          if (tt === 'tre') soTre++;
        }
        return { c, tt };
      });
      if (coViec) soO++;
      // Không chia theo tuần nữa: 1 danh sách, giữ thứ tự nái đẻ (mới đẻ ở trên)
      if (!nhomMap.tatCa) nhomMap.tatCa = { k: 'tatCa', ten: '', hang: [] };
      nhomMap.tatCa.hang.push({ nai, o, coViec });
    });
    const nhom = Object.values(nhomMap);
    return { nhom, theoCot, soViec: Object.keys(theoCot).length, soO, soTre };
  }, [dsNai, cot, soCai]);

  const xacNhan = (tieuDe, cacO) => {
    if (!cacO.length) return;
    Alert.alert(tieuDe, `Đánh dấu đã làm cho ${cacO.length} ô?`, [
      { text: 'Hủy', style: 'cancel' },
      { text: 'Đã làm', onPress: () => ghi(cacO, true) },
    ]);
  };

  // ===== Giao diện =====
  if (cot.length === 0) {
    return (
      <View style={{ padding: 20 }}>
        <Text style={{ fontSize: 14, fontWeight: 'bold', color: '#495057', textAlign: 'center', lineHeight: 21 }}>
          Chưa có lịch "Sau ngày đẻ".{'\n'}Vào tab ⚙️ Lịch Vắc-xin, thêm các việc sau đẻ (sắt, cầu trùng, myco…) để hiện bảng chuồng đẻ.
        </Text>
      </View>
    );
  }

  const rongMH = Dimensions.get('window').width;
  const COT_TEN = 84;
  const oRong = Math.max(44, Math.floor((rongMH - 24 - COT_TEN - 12) / cot.length));
  const rongBang = COT_TEN + oRong * cot.length + 12;
  const nhomHien = nhom
    .map((g) => ({ ...g, hien: chiCoViec ? g.hang.filter((h) => h.coViec) : g.hang }))
    .filter((g) => g.hien.length > 0);

  const veO = (tt) => {
    if (tt === 'xong') return { nen: '#1f6f4a', vien: 0, mauVien: '#1f6f4a', chu: '✓', mauChu: '#ffffff' };
    if (tt === 'tre') return { nen: '#b42318', vien: 0, mauVien: '#b42318', chu: '!', mauChu: '#ffffff' };
    if (tt === 'homNay') return { nen: '#fff4ec', vien: 2, mauVien: '#c2410c', chu: '•', mauChu: '#c2410c' };
    if (tt === 'sot') return { nen: '#ffffff', vien: 1.5, mauVien: '#f1a7a0', chu: '–', mauChu: '#d0645b' };
    return { nen: '#eef0ec', vien: 0, mauVien: '#eef0ec', chu: '', mauChu: '#868e96' };
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#f5f6f3' }}>
      {/* Tóm tắt + lọc */}
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10, gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 12, color: '#5b625e', fontWeight: '600' }}>Hôm nay {ngayNgan(new Date())} · {dsNai.length} ổ đang nuôi con</Text>
          <Text style={{ fontSize: 15, fontWeight: '800', color: '#1b1f1d', marginTop: 2 }}>
            {soO ? `${soViec} việc · ${soO} ổ${soTre ? ` · ${soTre} quá hạn` : ''}` : 'Đã xong hết việc hôm nay'}
          </Text>
        </View>
        <TouchableOpacity onPress={() => setChiCoViec(!chiCoViec)} style={{ borderWidth: 1, borderColor: '#cfd5cc', backgroundColor: '#ffffff', borderRadius: 18, paddingHorizontal: 12, paddingVertical: 8 }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: '#1b1f1d' }}>{chiCoViec ? `Xem tất cả ${dsNai.length} ổ` : 'Chỉ ổ có việc'}</Text>
        </TouchableOpacity>
      </View>

      <ScrollView horizontal={rongBang > rongMH} bounces={false} contentContainerStyle={{ flexGrow: 1 }}>
        <View style={{ width: Math.max(rongBang, rongMH), flex: 1 }}>
          {/* Hàng tên cột: chạm = xong cả cột */}
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', paddingLeft: 14, paddingVertical: 4, backgroundColor: '#ffffff', borderTopWidth: 1, borderBottomWidth: 1, borderColor: '#e4e7e2' }}>
            <Text style={{ width: COT_TEN, fontSize: 11, fontWeight: '700', color: '#5b625e', paddingBottom: 4 }}>Nái · ngày</Text>
            {cot.map((c) => {
              const canLam = theoCot[c.ngay] || [];
              return (
                <TouchableOpacity key={`cot_${c.ngay}`} activeOpacity={0.6}
                  onPress={() => (canLam.length ? xacNhan(`N${c.ngay}: ${c.ten}`, canLam) : Alert.alert(`N${c.ngay}: ${c.ten}`, 'Cột này hôm nay không có ổ nào tới hạn.'))}
                  style={{ width: oRong, alignItems: 'center', paddingVertical: 4, minHeight: 44 }}>
                  <Text style={{ fontSize: 12, fontWeight: '800', color: canLam.length ? '#c2410c' : '#1b1f1d' }}>N{c.ngay}</Text>
                  <Text numberOfLines={2} style={{ fontSize: 9.5, lineHeight: 11, color: '#5b625e', textAlign: 'center' }}>{c.ten}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 120 }}>
            {dsNai.length === 0 && (
              <Text style={{ margin: 24, textAlign: 'center', color: '#5b625e', fontWeight: '600' }}>Hiện không có nái nào đang nuôi con.</Text>
            )}
            {dsNai.length > 0 && nhomHien.length === 0 && (
              <View style={{ margin: 16, padding: 16, borderRadius: 12, backgroundColor: '#e8f3ec' }}>
                <Text style={{ color: '#1f6f4a', fontWeight: '700', textAlign: 'center' }}>Chuồng đẻ hôm nay đã làm xong hết.</Text>
              </View>
            )}
            {nhomHien.map((g) => {
              const canLam = [];
              g.hang.forEach((h) => h.o.forEach((x) => { if (x.tt === 'homNay' || x.tt === 'tre') canLam.push({ nai: h.nai, c: x.c }); }));
              return (
                <View key={`nhom_${g.k}`} style={{ marginTop: 10, marginHorizontal: 10, backgroundColor: '#ffffff', borderRadius: 12, borderWidth: 1, borderColor: '#e4e7e2', overflow: 'hidden' }}>
                  {g.hien.map((h) => (
                    <View key={`hang_${h.nai.maTai}_${+h.nai.ngayDe}`} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 4, paddingLeft: 12, borderTopWidth: 1, borderTopColor: '#f1f3ef' }}>
                      <View style={{ width: COT_TEN - 2 }}>
                        <Text style={{ fontSize: 13, fontWeight: '700', color: '#1b1f1d' }} numberOfLines={1}>{h.nai.maTai}</Text>
                        <Text style={{ fontSize: 10.5, color: '#5b625e' }}>{h.nai.tuoi} ngày</Text>
                      </View>
                      {h.o.map((x) => {
                        const v = veO(x.tt);
                        return (
                          <View key={`o_${x.c.ngay}`} style={{ width: oRong, alignItems: 'center' }}>
                            <TouchableOpacity activeOpacity={0.6}
                              onPress={() => (x.tt === 'xong' ? hoiBoTick(ghi, h.nai, x.c) : ghi([{ nai: h.nai, c: x.c }], true))}
                              onLongPress={() => setChonNgayCho({ nai: h.nai, c: x.c })}
                              accessibilityLabel={`${h.nai.maTai} ngày ${x.c.ngay}`}
                              style={{ width: 36, height: 36, borderRadius: 9, backgroundColor: v.nen, borderWidth: v.vien, borderColor: v.mauVien, alignItems: 'center', justifyContent: 'center' }}>
                              <Text style={{ color: v.mauChu, fontSize: 16, fontWeight: '900' }}>{v.chu}</Text>
                            </TouchableOpacity>
                          </View>
                        );
                      })}
                    </View>
                  ))}
                </View>
              );
            })}
            {/* Chú thích */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12, marginTop: 14, paddingHorizontal: 12 }}>
              {[['#1f6f4a', 'Đã làm'], ['#c2410c', 'Tới hạn'], ['#b42318', 'Quá hạn'], ['#f1a7a0', 'Bỏ sót'], ['#dfe3dc', 'Chưa tới']].map(([m, t]) => (
                <View key={t} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: m }} />
                  <Text style={{ fontSize: 11, color: '#3f4542' }}>{t}</Text>
                </View>
              ))}
            </View>
            <Text style={{ fontSize: 11, color: '#868e96', textAlign: 'center', marginTop: 8, paddingHorizontal: 20, lineHeight: 16 }}>
              Chạm ô để đánh dấu / bỏ đánh dấu (làm trước lịch cũng tick được). Nhấn giữ ô để chọn ngày đã làm. Chạm tên cột để đánh dấu xong cả cột.
            </Text>
            <ChonNgayLam muc={chonNgayCho} ghi={ghi} onXong={() => setChonNgayCho(null)} />
          </ScrollView>
        </View>
      </ScrollView>
    </View>
  );
}


// ↩️ Bỏ đánh dấu: hỏi lại trước (tránh lỡ tay)
const hoiBoTick = (ghi, nai, c) => Alert.alert(
  'Bỏ đánh dấu?',
  `Bỏ đánh dấu "${c.ten}" (N${c.ngay}) của ổ ${nai.maTai}?\nViệc này sẽ chuyển lại thành chưa làm.`,
  [{ text: 'Không', style: 'cancel' }, { text: 'Bỏ đánh dấu', style: 'destructive', onPress: () => ghi([{ nai, c }], false) }]
);

// 📅 Chọn ngày đã làm (nhấn giữ 1 việc): từ ngày đẻ tới hôm nay
function ChonNgayLam({ muc, ghi, onXong }) {
  if (!muc) return null;
  return (
    <DateTimePickerModal
      isVisible
      mode="date"
      display="inline"
      locale="vi"
      date={new Date()}
      minimumDate={muc.nai.ngayDe}
      maximumDate={new Date()}
      confirmTextIOS="Xác nhận"
      cancelTextIOS="Hủy"
      onConfirm={(d) => { onXong(); ghi([{ nai: muc.nai, c: muc.c }], true, d); }}
      onCancel={onXong}
    />
  );
}

// ========================================================
// 🧩 TRÊN THẺ TỪNG NÁI (tab Heo đang đẻ): dải ô nhỏ cho biết việc nào đã làm / chưa làm
// ========================================================
const MAU = {
  xong: { nen: '#1f6f4a', vien: '#1f6f4a', chu: '✓', mauChu: '#ffffff' },
  homNay: { nen: '#fff4ec', vien: '#c2410c', chu: '•', mauChu: '#c2410c' },
  tre: { nen: '#b42318', vien: '#b42318', chu: '!', mauChu: '#ffffff' },
  sot: { nen: '#ffffff', vien: '#f1a7a0', chu: '–', mauChu: '#d0645b' },
  chua: { nen: '#eef0ec', vien: '#eef0ec', chu: '', mauChu: '#868e96' },
};

export function DaiViecO({ du, maTai, ngayDe, onMo }) {
  if (!du || !du.cot || du.cot.length === 0) return null;
  const nai = du.naiTuThe(maTai);
  if (!nai || nai.tuoi < 0) return null;
  const tts = du.cot.map((c) => du.trangThai(nai, c));
  const daLam = tts.filter((t) => t === 'xong').length;
  const canLam = tts.filter((t) => t === 'homNay' || t === 'tre').length;
  const tre = tts.filter((t) => t === 'tre').length;
  return (
    <TouchableOpacity activeOpacity={0.7} onPress={() => onMo(nai)}
      style={{ marginTop: 6, paddingVertical: 6, paddingHorizontal: 6, borderRadius: 8, backgroundColor: canLam ? '#fff8f2' : '#f6f8f5', borderWidth: 1, borderColor: canLam ? '#ffd3b6' : '#e4e7e2' }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 3 }}>
        {tts.map((t, i) => (
          <View key={i} style={{ width: 14, height: 14, borderRadius: 3, backgroundColor: MAU[t].nen, borderWidth: t === 'homNay' || t === 'sot' ? 1.5 : 0, borderColor: MAU[t].vien }} />
        ))}
      </View>
      <Text style={{ fontSize: 10, fontWeight: '700', marginTop: 4, color: tre ? '#b42318' : canLam ? '#c2410c' : '#3f4542' }} numberOfLines={1} allowFontScaling={false}>
        {canLam ? `${canLam} việc cần làm${tre ? ` · ${tre} trễ` : ''}` : `Đã làm ${daLam}/${tts.length} việc`} ›
      </Text>
    </TouchableOpacity>
  );
}

// Cửa sổ việc của 1 ổ: danh sách việc theo mốc ngày, chạm để tick / bỏ tick
// Danh sách việc của 1 ổ (dùng trong cửa sổ việc ổ và cửa sổ chi tiết nái)
export function DanhSachViecO({ du, nai }) {
  const [chonNgayCho, setChonNgayCho] = useState(null);
  if (!du || !nai) return null;
  if (!du.cot.length) return <Text style={{ fontSize: 12, color: '#8a929a' }}>Chưa có lịch "Sau ngày đẻ" trong Lịch Vắc-xin.</Text>;
  const ds = du.cot.map((c) => ({ c, tt: du.trangThai(nai, c) }));
  const daLamCua = (c) => {
    const ban = (du.soCai[maDoc(nai.idDe)] || {}).daLam || {};
    const x = c.viec.map((v) => ban[v.id]).find((y) => y && !y.huy);
    return x ? `${String(x.ngay || '').slice(0, 5)}${x.nguoi ? ' · ' + x.nguoi : ''}` : '';
  };
  const nhanTT = { xong: 'Đã làm', homNay: 'Tới hạn', tre: 'Quá hạn', sot: 'Bỏ sót', chua: 'Chưa tới' };
  return (
    <View>
      {ds.map(({ c, tt }) => {
        const m = MAU[tt];
        return (
          <TouchableOpacity key={`v_${c.ngay}`} activeOpacity={0.6} onPress={() => (tt === 'xong' ? hoiBoTick(du.ghi, nai, c) : du.ghi([{ nai, c }], true))} onLongPress={() => setChonNgayCho({ nai, c })} delayLongPress={350}
            style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: '#f1f3ef', gap: 10 }}>
            <View style={{ width: 30, height: 30, borderRadius: 8, backgroundColor: m.nen, borderWidth: tt === 'homNay' || tt === 'sot' ? 2 : 0, borderColor: m.vien, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: m.mauChu, fontWeight: '900', fontSize: 15 }}>{m.chu}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 13.5, fontWeight: '700', color: '#1b1f1d' }}>N{c.ngay} · {c.ten}</Text>
              <Text style={{ fontSize: 11, color: tt === 'tre' ? '#b42318' : '#5b625e', marginTop: 1 }}>
                {tt === 'xong' ? `Đã làm ${daLamCua(c)}` : nhanTT[tt]}
              </Text>
            </View>
          </TouchableOpacity>
        );
      })}
      <ChonNgayLam muc={chonNgayCho} ghi={du.ghi} onXong={() => setChonNgayCho(null)} />
    </View>
  );
}

// Cửa sổ việc của 1 ổ: danh sách việc theo mốc ngày, chạm để tick / bỏ tick
export function ModalViecO({ du, nai, onClose }) {
  if (!du || !nai) return null;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <TouchableOpacity activeOpacity={1} onPress={onClose} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: 18 }}>
        <TouchableOpacity activeOpacity={1} style={{ backgroundColor: '#ffffff', borderRadius: 14, padding: 14, maxHeight: '82%' }}>
          <Text style={{ fontSize: 16, fontWeight: '900', color: '#1b1f1d' }}>Việc ổ đẻ · {nai.maTai}</Text>
          <Text style={{ fontSize: 12, color: '#5b625e', marginTop: 2, marginBottom: 10 }}>
            Đẻ {ngayNgan(nai.ngayDe)} · heo con {nai.tuoi} ngày tuổi · chạm để đánh dấu, nhấn giữ để chọn ngày đã làm
          </Text>
          <ScrollView style={{ flexShrink: 1 }}><DanhSachViecO du={du} nai={nai} /></ScrollView>
          <TouchableOpacity onPress={onClose} style={{ marginTop: 8, paddingVertical: 10, borderRadius: 8, alignItems: 'center', backgroundColor: '#f1f3f5' }}>
            <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#495057' }}>Đóng</Text>
          </TouchableOpacity>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
}
export const MAU_O_VIEC = MAU;