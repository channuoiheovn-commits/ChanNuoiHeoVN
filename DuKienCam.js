// ========================================================
// 🌾 DỰ KIẾN TIÊU THỤ CÁM (tính ngay trong app, không cần công thức Google Sheet)
//
// Định mức: mỗi trại tự nhập (kg/con/ngày), lưu ở Firestore: Dinh_Muc_Cam/{maTrai}
//   Chưa nhập thì dùng SỐ MẶC ĐỊNH THAM KHẢO bên dưới.
//
// CÁCH TÍNH (mô phỏng từng ngày trong khoảng cần tính):
// 🐖 Cám nái: từng nái còn nuôi, xác định giai đoạn mỗi ngày từ sự kiện cuối cùng
//    - Phối  -> 3 giai đoạn bầu: Sau phối · Mang thai · Phát triển thai (mốc ngày do trại chỉnh)
//               (dự kiến đẻ = phối + 114 ngày)
//    - Đẻ    -> nuôi con đến khi cai sữa (đẻ + số ngày cai sữa)
//    - Cai sữa -> chờ phối (số ngày chờ phối), sau đó coi như phối lại -> mang thai
//    - Hậu bị / lốc / sảy / chưa có sự kiện -> chờ phối
// 🐷 Cám heo con & heo thịt: theo TUẦN TUỔI
//    - Heo con đang theo mẹ: lấy từ lần đẻ của nái đang nuôi con (số chọn nuôi / sơ sinh sống)
//    - Heo con sẽ sinh trong kỳ: số con nuôi bình quân của trại
//    - Heo đã cai sữa: số con theo tuần tuổi ở tab Heo thịt (3, 4, 5... 30 tuần)
//    - Heo lớn dần mỗi ngày nên định mức tự tăng; quá "tuần xuất bán" thì thôi tính
// ========================================================
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, Modal, ScrollView, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { doc, onSnapshot, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from './FirebaseConfig';
import { parseToDateObject } from './DateUtils';
import { layMaTrai, laChuTrai, dauSua } from './nguoiNhap';

const NGAY = 86400000;

// ---------- ĐỊNH MỨC MẶC ĐỊNH (THAM KHẢO) ----------
export const DINH_MUC_MAC_DINH = {
  nai: {
    choPhoi: 3.0,       // Hậu bị, chờ phối, sau cai sữa
    sauPhoi: 2.2,       // Giai đoạn sau phối (ngày 1 -> sauPhoiDen)
    mangThai: 2.4,      // Giai đoạn mang thai (giữa 2 mốc)
    phatTrienThai: 3.0, // Giai đoạn phát triển thai (phatTrienTu -> đẻ)
    nuoi1: 2.5,         // Nuôi con · Mới đẻ (ngày 1 -> nuoiDauDen)
    nuoi2: 4.5,         // Nuôi con · Tăng dần (giữa 2 mốc)
    nuoi3: 7.0,         // Nuôi con · Cao điểm (nuoiCuoiTu -> cai sữa)
  },
  sauPhoiDen: 30,     // Sau phối: ngày 1 đến ngày này
  phatTrienTu: 85,    // Phát triển thai: từ ngày này đến lúc đẻ
  nuoiDauDen: 3,      // Nuôi con · Mới đẻ: ngày 1 đến ngày này
  nuoiCuoiTu: 11,     // Nuôi con · Cao điểm: từ ngày này đến cai sữa
  tapAnTu: 5,         // Heo con theo mẹ bắt đầu tập ăn từ ngày tuổi này (trước đó không tính)
  tapAnKg: 0.03,      // Lượng tập ăn khi còn theo mẹ (kg/con/ngày)
  // Sau cai sữa: chia giai đoạn theo CÂN NẶNG heo (denKg). Giai đoạn đầu bắt đầu từ lúc cai sữa,
  // mỗi giai đoạn sau bắt đầu từ cân nặng kết thúc của giai đoạn trước. ten = tên cám (không bắt buộc)
  heoThit: [
    { ten: 'Cám Tập Ăn', denKg: 10, kg: 0.3 },
    { ten: 'Cám Heo Con', denKg: 20, kg: 0.7 },
    { ten: 'Cám Heo Choai', denKg: 45, kg: 1.5 },
    { ten: 'Cám Vỗ Béo', denKg: 100, kg: 2.6 },
    { ten: 'Cám Xuất Chuồng', denKg: 115, kg: 3.2 },
  ],
  kgCaiSua: 7,        // Cân nặng heo con lúc cai sữa
  kgXuat: 115,        // Cân nặng lúc xuất chuồng (đạt ở tuần tuanXuatBan)
  ngayCaiSua: 22,     // Số ngày nuôi con đến cai sữa
  ngayChoPhoi: 5,     // Số ngày từ cai sữa đến phối lại
  tuanXuatBan: 21,    // Tuần tuổi xuất chuồng (quá tuần này không tính cám)
  kgMoiBao: 25,       // Để quy ra số bao
  tanMoiXe: 0,        // Cỡ xe cám (tấn), 0 = trại mua theo bao, không hiện phần xe
};

const NGAY_DE = 114;

const so = (v) => {
  const n = Number(String(v ?? '').replace(',', '.').trim());
  return isNaN(n) ? 0 : n;
};
const chuanSk = (sk) => String(sk || '').trim().normalize('NFC').toUpperCase();
const trangThai = (n) => String(n?.trangThaiDienThoai || n?.trangThaiCotH || n?.trangThai || '').trim().normalize('NFC').toUpperCase();
const nuoiCuaO = (de) => (so(de.chonNuoi) > 0 ? so(de.chonNuoi) : Math.max(0, so(de.soHeo) - so(de.khoThai) - so(de.chetNgop)));
const ngayBatDau = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };

// Ghép định mức đã lưu với mặc định (thiếu trường nào lấy mặc định trường đó)
export const ghepDinhMuc = (luu) => {
  const m = DINH_MUC_MAC_DINH;
  if (!luu) return m;
  const n = luu.nai || {};
  // Bản lưu cũ (mangThai1/mangThai2) -> đổi sang 3 giai đoạn mới
  const naiMoi = {
    choPhoi: n.choPhoi, nuoi1: n.nuoi1, nuoi2: n.nuoi2, nuoi3: n.nuoi3,
    sauPhoi: n.sauPhoi ?? n.mangThai1, mangThai: n.mangThai ?? n.mangThai1, phatTrienThai: n.phatTrienThai ?? n.mangThai2,
  };
  Object.keys(naiMoi).forEach((k) => { if (naiMoi[k] === undefined || naiMoi[k] === null || naiMoi[k] === '') delete naiMoi[k]; });
  let sauPhoiDen = so(luu.sauPhoiDen) || m.sauPhoiDen;
  let phatTrienTu = so(luu.phatTrienTu) || m.phatTrienTu;
  if (!(sauPhoiDen >= 1 && phatTrienTu > sauPhoiDen + 1 && phatTrienTu <= NGAY_DE)) { sauPhoiDen = m.sauPhoiDen; phatTrienTu = m.phatTrienTu; }
  const ngayCai = so(luu.ngayCaiSua) || m.ngayCaiSua;
  let nuoiDauDen = so(luu.nuoiDauDen) || m.nuoiDauDen;
  let nuoiCuoiTu = so(luu.nuoiCuoiTu) || m.nuoiCuoiTu;
  if (!(nuoiDauDen >= 1 && nuoiCuoiTu > nuoiDauDen + 1 && nuoiCuoiTu <= ngayCai)) { nuoiDauDen = m.nuoiDauDen; nuoiCuoiTu = m.nuoiCuoiTu; }
  return {
    nai: { ...m.nai, ...naiMoi },
    sauPhoiDen, phatTrienTu, nuoiDauDen, nuoiCuoiTu,
    // Bản lưu cũ chia theo tuần tuổi (không có denKg) -> dùng mẫu mới theo cân nặng
    heoThit: Array.isArray(luu.heoThit) && luu.heoThit.length && luu.heoThit.every((b) => so(b.denKg) > 0) ? luu.heoThit : m.heoThit,
    kgCaiSua: so(luu.kgCaiSua) || m.kgCaiSua,
    kgXuat: so(luu.kgXuat) || m.kgXuat,
    tapAnTu: luu.tapAnTu !== undefined && luu.tapAnTu !== '' ? so(luu.tapAnTu) : m.tapAnTu,
    tapAnKg: luu.tapAnKg !== undefined && luu.tapAnKg !== '' ? so(luu.tapAnKg) : m.tapAnKg,
    ngayCaiSua: so(luu.ngayCaiSua) || m.ngayCaiSua,
    ngayChoPhoi: so(luu.ngayChoPhoi) || m.ngayChoPhoi,
    tuanXuatBan: so(luu.tuanXuatBan) || m.tuanXuatBan,
    kgMoiBao: so(luu.kgMoiBao) || m.kgMoiBao,
    tanMoiXe: so(luu.tanMoiXe),
  };
};

// ---------- ĐƯỜNG TĂNG TRỌNG ----------
// App theo dõi heo theo TUỔI, nên cần đổi tuổi -> cân nặng. Dùng dáng đường tăng trọng chuẩn
// (lúc đầu lớn chậm, sau nhanh dần), kéo cho khớp 2 mốc của trại: cai sữa (ngày, kg) và xuất chuồng (tuần, kg).
const DANG_TANG_TRONG = [ // [tỷ lệ thời gian, tỷ lệ cân nặng] từ cai sữa (0) đến xuất (1)
  [0, 0], [0.06, 0.024], [0.13, 0.055], [0.2, 0.088], [0.26, 0.12], [0.33, 0.16], [0.4, 0.205],
  [0.47, 0.25], [0.53, 0.3], [0.6, 0.39], [0.67, 0.48], [0.73, 0.56], [0.8, 0.66], [0.87, 0.77], [0.93, 0.88], [1, 1],
];
export const canNangTheoTuoi = (dm, tuoiNgay) => {
  const t0 = so(dm.ngayCaiSua), t1 = so(dm.tuanXuatBan) * 7, w0 = so(dm.kgCaiSua), w1 = so(dm.kgXuat);
  if (!(t1 > t0)) return w0;
  const x = Math.min(1, Math.max(0, (tuoiNgay - t0) / (t1 - t0)));
  for (let i = 1; i < DANG_TANG_TRONG.length; i++) {
    const [xa, ya] = DANG_TANG_TRONG[i - 1], [xb, yb] = DANG_TANG_TRONG[i];
    if (x <= xb) return w0 + (w1 - w0) * (ya + ((x - xa) / (xb - xa)) * (yb - ya));
  }
  return w1;
};
// ⚖️ Chữ gợi ý "≈ khoảng X kg/con" theo tuần tuổi (dùng ở ô nhập tuần khi Nhập heo).
// Dùng định mức của trại nếu đã đọc (global.__pigvnDinhMuc), chưa có thì dùng mẫu chung.
export const chuKgTheoTuan = (tuan) => {
  const t = Number(tuan);
  if (!(t > 0)) return '';
  const dm = global.__pigvnDinhMuc || ghepDinhMuc(null);
  const ngay = t * 7 - 3; // giữa tuần
  if (ngay < so(dm.ngayCaiSua)) return `≈ Heo ${t} tuần khoảng ${so(dm.kgCaiSua)} kg/con trở xuống (vừa cai sữa)`;
  const kg = canNangTheoTuoi(dm, ngay);
  const tron = kg < 30 ? Math.round(kg) : Math.round(kg / 5) * 5;
  return `≈ Heo ${t} tuần khoảng ${tron} kg/con`;
};
// Tuần tuổi (ước tính) khi heo đạt cân nặng kg -> để hiện gợi ý "≈ tuần" trong cài đặt
export const tuanKhiDat = (dm, kg) => {
  for (let d = so(dm.ngayCaiSua); d <= so(dm.tuanXuatBan) * 7; d++) if (canNangTheoTuoi(dm, d) >= kg) return Math.min(so(dm.tuanXuatBan), Math.floor(d / 7) + 1);
  return so(dm.tuanXuatBan);
};
const dongTheoCan = (dm, kgHeo) => dm.heoThit.find((b) => kgHeo < so(b.denKg)) || dm.heoThit[dm.heoThit.length - 1] || null;
const tenDong = (b) => (b && String(b.ten || '').trim()) || (b ? `Đến ${b.denKg} kg` : '');

// ---------- TÍNH TOÁN ----------
// tu, den: mốc thời gian (ms). Mô phỏng từ hôm nay; chỉ cộng những ngày nằm trong [tu, den)
export const tinhDuKienCam = ({ danhSachLichSu, soNai, dataHeoThit, dinhMuc, tu, den }) => {
  const dm = dinhMuc;
  const homNay = ngayBatDau(Date.now());
  const ketThuc = ngayBatDau(den);
  const kq = { nai: { choPhoi: 0, sauPhoi: 0, mangThai: 0, phatTrienThai: 0, nuoi1: 0, nuoi2: 0, nuoi3: 0 }, heoTheoMe: 0, heoCai: 0, soNai: 0, theoCam: {} };

  // Sự kiện theo nái
  const theoNai = {};
  (Array.isArray(danhSachLichSu) ? danhSachLichSu : []).forEach((e) => {
    if (!e || e.actionType === 'delete' || !e.maTai) return;
    const sk = chuanSk(e.suKien);
    if (!['PHỐI', 'ĐẺ', 'CAI SỮA', 'LỐC', 'SẢY THAI', 'THẢI'].includes(sk)) return;
    const d = parseToDateObject(e.ngay);
    if (!d) return;
    const ma = String(e.maTai).toUpperCase().trim();
    (theoNai[ma] = theoNai[ma] || []).push({ ...e, _sk: sk, _t: d.getTime() });
  });
  Object.values(theoNai).forEach((m) => m.sort((a, b) => a._t - b._t));

  // Số con nuôi bình quân/ổ trong 12 tháng gần nhất (cho các ổ sẽ đẻ trong kỳ)
  let tongNuoi = 0, soO = 0;
  Object.values(theoNai).forEach((ds) => ds.forEach((e) => {
    if (e._sk === 'ĐẺ' && homNay - e._t < 365 * NGAY) { tongNuoi += nuoiCuaO(e); soO += 1; }
  }));
  const nuoiBinhQuan = soO > 0 ? tongNuoi / soO : 12;

  // Danh sách nái còn nuôi: theo sổ mã tai (bỏ nái Thải); sổ trống thì lấy theo nhật ký
  const dsMa = new Set();
  const coSo = Array.isArray(soNai) && soNai.length > 0;
  if (coSo) soNai.forEach((n) => { if (n && n.maTai && trangThai(n) !== 'THẢI') dsMa.add(String(n.maTai).toUpperCase().trim()); });
  else Object.keys(theoNai).forEach((m) => dsMa.add(m));

  const lua = []; // Các lứa heo con: { sinh: ms, soCon }
  const trongKhoang = (D) => D >= tu && D < den;

  dsMa.forEach((ma) => {
    const ds = theoNai[ma] || [];
    if (ds.some((e) => e._sk === 'THẢI')) return;
    kq.soNai += 1;
    const cuoi = [...ds].reverse().find((e) => e._sk !== 'THẢI');

    // Trạng thái hôm nay
    let gd = 'CHO', moc = homNay, sauCai = false;
    if (cuoi && cuoi._sk === 'PHỐI') { gd = 'MANG'; moc = ngayBatDau(cuoi._t); }
    else if (cuoi && cuoi._sk === 'ĐẺ') {
      gd = 'NUOI'; moc = ngayBatDau(cuoi._t);
      lua.push({ sinh: moc, soCon: nuoiCuaO(cuoi) });
    } else if (cuoi && cuoi._sk === 'CAI SỮA') { gd = 'CHO'; moc = ngayBatDau(cuoi._t); sauCai = true; }

    for (let D = homNay; D < ketThuc; D += NGAY) {
      // Chuyển giai đoạn
      if (gd === 'MANG' && (D - moc) / NGAY >= NGAY_DE) {
        gd = 'NUOI'; moc = D;
        lua.push({ sinh: D, soCon: nuoiBinhQuan });
      } else if (gd === 'NUOI' && (D - moc) / NGAY >= dm.ngayCaiSua) {
        gd = 'CHO'; moc = D; sauCai = true;
      } else if (gd === 'CHO' && sauCai && (D - moc) / NGAY >= dm.ngayChoPhoi) {
        gd = 'MANG'; moc = D; sauCai = false;
      }
      if (!trongKhoang(D)) continue;
      if (gd === 'MANG') {
        const n = Math.floor((D - moc) / NGAY) + 1;
        if (n <= dm.sauPhoiDen) kq.nai.sauPhoi += so(dm.nai.sauPhoi);
        else if (n < dm.phatTrienTu) kq.nai.mangThai += so(dm.nai.mangThai);
        else kq.nai.phatTrienThai += so(dm.nai.phatTrienThai);
      } else if (gd === 'NUOI') {
        const n = Math.floor((D - moc) / NGAY) + 1;
        if (n <= dm.nuoiDauDen) kq.nai.nuoi1 += so(dm.nai.nuoi1);
        else if (n < dm.nuoiCuoiTu) kq.nai.nuoi2 += so(dm.nai.nuoi2);
        else kq.nai.nuoi3 += so(dm.nai.nuoi3);
      }
      else kq.nai.choPhoi += so(dm.nai.choPhoi);
    }
  });

  // Heo đã cai sữa: số con theo tuần tuổi ở tab Heo thịt
  const h = dataHeoThit || {};
  for (let w = 2; w <= 30; w++) {
    const soCon = so(h[`${w} Tuần`] ?? h[`t${w}`]);
    if (soCon > 0) lua.push({ sinh: homNay - ((w - 1) * 7 + 3) * NGAY, soCon, daCai: true });
  }

  // Cộng cám heo con & heo thịt từng ngày theo tuần tuổi
  lua.forEach((l) => {
    for (let D = Math.max(homNay, l.sinh); D < ketThuc; D += NGAY) {
      if (!trongKhoang(D)) continue;
      const tuoiNgay = (D - l.sinh) / NGAY;
      const tuan = Math.floor(tuoiNgay / 7) + 1;
      if (tuan > dm.tuanXuatBan) break;
      const theoMe = !l.daCai && tuoiNgay < dm.ngayCaiSua;
      const b = theoMe ? null : dongTheoCan(dm, canNangTheoTuoi(dm, tuoiNgay));
      // Còn theo mẹ: chỉ tính tập ăn từ ngày tuổi tapAnTu; sau cai sữa tính theo giai đoạn cân nặng
      const kg = theoMe ? (tuoiNgay >= dm.tapAnTu ? l.soCon * so(dm.tapAnKg) : 0) : (b ? l.soCon * so(b.kg) : 0);
      if (!kg) continue;
      if (theoMe) kq.heoTheoMe += kg; else kq.heoCai += kg;
      const ten = tenDong(b) || tenDong(dm.heoThit[0]) || 'Tập ăn';
      kq.theoCam[ten] = (kq.theoCam[ten] || 0) + kg;
    }
  });

  const tongNai = Object.values(kq.nai).reduce((a, b) => a + b, 0);
  return { ...kq, tongNai, tongHeo: kq.heoTheoMe + kq.heoCai, tong: tongNai + kq.heoTheoMe + kq.heoCai, soNgay: Math.round((den - tu) / NGAY) };
};

// ---------- GIAO DIỆN ----------
const dinhDang = (kg) => Math.round(kg).toLocaleString('vi-VN');
const soBao = (kg, bao) => Math.ceil(kg / (bao || 25));
// "3 Bao + 12kg": số bao chẵn + số kg lẻ còn lại (chưa tới 1 bao thì chỉ ghi kg)
const baoVaKg = (kg, bao) => {
  const b = bao || 25;
  const chan = Math.floor(kg / b);
  const le = kg - chan * b;
  const chuLe = le < 10 ? le.toFixed(1).replace('.', ',').replace(',0', '') : String(Math.round(le));
  if (chan <= 0) return `${chuLe} kg`;
  return Math.round(le) <= 0 ? `${chan} bao` : `${chan} Bao + ${chuLe}kg`;
};
const KY = [
  { ma: 'HOM_NAY', ten: 'Hôm nay' },
  { ma: 'CON_LAI', ten: 'Còn lại tháng' },
  { ma: 'THANG_SAU', ten: 'Tháng sau' },
];
const tinhKy = (ma) => {
  const nay = new Date(); nay.setHours(0, 0, 0, 0);
  if (ma === 'HOM_NAY') return { tu: nay.getTime(), den: nay.getTime() + NGAY };
  if (ma === 'THANG_SAU') return { tu: new Date(nay.getFullYear(), nay.getMonth() + 1, 1).getTime(), den: new Date(nay.getFullYear(), nay.getMonth() + 2, 1).getTime() };
  return { tu: nay.getTime(), den: new Date(nay.getFullYear(), nay.getMonth() + 1, 1).getTime() };
};

// Màu theo nhóm: nái = cam đỏ, heo thịt = xanh ngọc
const MAU = {
  nai: { cham: '#D85A30', khuc: ['#FAECE7', '#F5C4B3', '#F0997B'], chu: ['#712B13', '#712B13', '#4A1B0C'] },
  heo: { cham: '#1D9E75', chipNen: '#E1F5EE', chipChu: '#085041', khuc: ['#E1F5EE', '#9FE1CB', '#5DCAA5', '#1D9E75', '#0F6E56', '#085041'], chu: ['#085041', '#085041', '#04342C', '#E1F5EE', '#E1F5EE', '#E1F5EE'] },
};

// Một nhóm cám: số bao (to) ở trên, số kg (nhỏ) ở dưới
const DongNhom = ({ ten, mau, kg, bao, chip }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderTopWidth: 0.5, borderTopColor: '#e9ecef' }}>
    <View style={{ flex: 1, paddingRight: 8 }}>
      <Text style={{ fontSize: 14, fontWeight: '700', color: '#1b1f1d' }}><Text style={{ color: mau }}>● </Text>{ten}</Text>
      {chip && chip.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 4 }}>
          {chip.map(([t, k]) => (
            <View key={t} style={{ backgroundColor: MAU.heo.chipNen, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2, marginRight: 5, marginTop: 4 }}>
              <Text style={{ fontSize: 11.5, color: MAU.heo.chipChu, fontWeight: '600' }}>{t} {baoVaKg(k, bao)}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
    <View style={{ alignItems: 'flex-end' }}>
      {kg < (bao || 25) ? (
        // Chưa đủ 1 bao: chỉ hiện số kg
        <Text style={{ fontSize: 16, fontWeight: '900', color: '#1b1f1d' }}>{kg < 10 ? kg.toFixed(1).replace('.', ',') : dinhDang(kg)} kg</Text>
      ) : (
        <>
          <Text style={{ fontSize: 16, fontWeight: '900', color: '#1b1f1d' }}>{soBao(kg, bao)} bao</Text>
          <Text style={{ fontSize: 11.5, color: '#8a929a' }}>{dinhDang(kg)} kg</Text>
        </>
      )}
    </View>
  </View>
);

function OSo({ giaTri, onDoi, rong = 70, coThe }) {
  return (
    <TextInput
      value={giaTri}
      onChangeText={onDoi}
      editable={coThe}
      keyboardType="decimal-pad"
      style={{ width: Math.round(rong * Math.max(1, typeof global.__pigvnHeSoChu === 'function' ? global.__pigvnHeSoChu() : 1)), height: 36, paddingVertical: 0, borderWidth: 1, borderColor: coThe ? '#ffd3b6' : '#e9ecef', borderRadius: 6, textAlign: 'center', fontSize: 14, color: '#111111', backgroundColor: coThe ? '#ffffff' : '#f8f9fa' }}
    />
  );
}

// Dải màu chia khúc: chạm vào khúc nào thì sửa khúc đó.
// moiHang: nhiều giai đoạn thì tự xuống hàng (mỗi hàng tối đa moiHang khúc) để chữ không bị ép hẹp
const DaiKhuc = ({ khuc, chon, onChon, mocDuoi, moiHang, banSua }) => {
  const n = moiHang && khuc.length > moiHang ? moiHang : khuc.length;
  const hang = [];
  for (let i = 0; i < khuc.length; i += n) hang.push(khuc.slice(i, i + n).map((k, j) => ({ ...k, moc: mocDuoi[i + j] })));
  return (
    <View>
      {hang.map((h, r) => (
        <View key={r} style={{ marginTop: r ? 4 : 0 }}>
          <View style={{ flexDirection: 'row', height: 38, borderRadius: 8, overflow: 'hidden', marginTop: 8 }}>
            {h.map((k, i) => (
              <TouchableOpacity key={k.ma} activeOpacity={0.75} onPress={() => onChon(chon === k.ma ? null : k.ma)}
                style={{ flex: Math.max(k.rong, 1), backgroundColor: k.nen, alignItems: 'center', justifyContent: 'center', marginLeft: i ? 2 : 0, borderWidth: chon === k.ma ? 2.5 : 0, borderColor: '#1b1f1d', paddingHorizontal: 2 }}>
                <Text style={{ fontSize: 11.5, fontWeight: '800', color: k.chu }} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{k.ten}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <View style={{ flexDirection: 'row', marginTop: 3 }}>
            {h.map((k, i) => (
              <Text key={k.ma} style={{ flex: Math.max(k.rong, 1), fontSize: 10.5, color: '#8a929a', marginLeft: i ? 2 : 0 }} numberOfLines={1}>{k.moc}</Text>
            ))}
          </View>
          {(() => {
            // Bảng sửa nằm ngay dưới hàng có khúc đang chọn; mũi tên chỉ đúng giữa khúc đó
            const vt = h.findIndex((k) => k.ma === chon);
            if (vt < 0 || !banSua) return null;
            const tong = h.reduce((t, k) => t + Math.max(k.rong, 1), 0);
            const truoc = h.slice(0, vt).reduce((t, k) => t + Math.max(k.rong, 1), 0);
            return banSua(((truoc + Math.max(h[vt].rong, 1) / 2) / tong) * 100);
          })()}
        </View>
      ))}
    </View>
  );
};

function ManHinhDinhMuc({ visible, onClose, dinhMuc, maTrai }) {
  const coThe = laChuTrai() && !!maTrai;
  const [nhap, setNhap] = useState(null);
  const [dangLuu, setDangLuu] = useState(false);
  const [chonNai, setChonNai] = useState(null);
  const [chonHeo, setChonHeo] = useState(null);
  const [chonNuoi, setChonNuoi] = useState(null);
  const cuonRef = useRef(null);   // để tự cuộn tới bảng sửa
  const viTri = useRef({});        // vị trí y của từng dải màu

  const tuDinhMuc = (dm) => ({
    nai: Object.fromEntries(Object.entries(dm.nai).map(([k, v]) => [k, String(v)])),
    heoThit: dm.heoThit.map((b) => ({ ten: String(b.ten || ''), denKg: String(b.denKg), kg: String(b.kg) })),
    kgCaiSua: String(dm.kgCaiSua), kgXuat: String(dm.kgXuat),
    tapAnTu: String(dm.tapAnTu), tapAnKg: String(dm.tapAnKg),
    ngayCaiSua: String(dm.ngayCaiSua), ngayChoPhoi: String(dm.ngayChoPhoi),
    tuanXuatBan: String(dm.tuanXuatBan), kgMoiBao: String(dm.kgMoiBao), tanMoiXe: dm.tanMoiXe ? String(dm.tanMoiXe) : '',
    sauPhoiDen: String(dm.sauPhoiDen), phatTrienTu: String(dm.phatTrienTu),
    nuoiDauDen: String(dm.nuoiDauDen), nuoiCuoiTu: String(dm.nuoiCuoiTu),
  });
  useEffect(() => {
    if (!visible) return;
    setNhap(tuDinhMuc(dinhMuc)); setChonNai(null); setChonHeo(null); setChonNuoi(null);
  }, [visible]);

  if (!nhap) return null;
  const sua = (fn) => setNhap((cu) => { const moi = JSON.parse(JSON.stringify(cu)); fn(moi); return moi; });
  const sach = (t) => t.replace(/[^0-9.,]/g, '').replace(',', '.');
  const soNguyen = (t) => t.replace(/\D/g, '');

  const luu = async () => {
    const heoThit = nhap.heoThit.map((b) => ({ ten: String(b.ten || '').trim(), denKg: so(b.denKg), kg: so(b.kg) }));
    const kgCai = so(nhap.kgCaiSua), kgX = so(nhap.kgXuat);
    if (!(kgCai > 0 && kgX > kgCai)) return Alert.alert('Thông báo', 'Cân nặng xuất chuồng phải lớn hơn cân nặng cai sữa.');
    if (heoThit.some((b, i) => b.denKg <= (i ? heoThit[i - 1].denKg : kgCai))) return Alert.alert('Thông báo', `Cân nặng các giai đoạn phải tăng dần (lớn hơn cân cai sữa ${kgCai} kg và lớn hơn giai đoạn trước).`);
    if (so(nhap.ngayCaiSua) < 14 || so(nhap.ngayCaiSua) > 60) return Alert.alert('Thông báo', 'Số ngày cai sữa nên từ 14 đến 60 ngày.');
    const spd = so(nhap.sauPhoiDen), ptt = so(nhap.phatTrienTu);
    if (!(spd >= 1 && ptt > spd + 1 && ptt <= NGAY_DE)) return Alert.alert('Thông báo', `Mốc ngày nái bầu chưa hợp lệ.\nSau phối đến ngày phải nhỏ hơn ngày bắt đầu phát triển thai, và phát triển thai bắt đầu trước ngày ${NGAY_DE}.`);
    const ndd = so(nhap.nuoiDauDen), nct = so(nhap.nuoiCuoiTu);
    if (!(ndd >= 1 && nct > ndd + 1 && nct <= so(nhap.ngayCaiSua))) return Alert.alert('Thông báo', `Mốc ngày nái nuôi con chưa hợp lệ.\nMới đẻ đến ngày phải nhỏ hơn ngày bắt đầu cao điểm, và cao điểm bắt đầu trước ngày cai sữa (${so(nhap.ngayCaiSua)}).`);
    setDangLuu(true);
    try {
      await setDoc(doc(db, 'Dinh_Muc_Cam', maTrai), {
        nai: Object.fromEntries(Object.entries(nhap.nai).map(([k, v]) => [k, so(v)])),
        sauPhoiDen: spd, phatTrienTu: ptt, nuoiDauDen: ndd, nuoiCuoiTu: nct,
        heoThit, kgCaiSua: kgCai, kgXuat: kgX, tapAnTu: so(nhap.tapAnTu), tapAnKg: so(nhap.tapAnKg),
        ngayCaiSua: so(nhap.ngayCaiSua), ngayChoPhoi: so(nhap.ngayChoPhoi),
        tuanXuatBan: so(nhap.tuanXuatBan), kgMoiBao: so(nhap.kgMoiBao) || 25, tanMoiXe: so(nhap.tanMoiXe),
        ...dauSua(), capNhatLuc: serverTimestamp(),
      });
      setDangLuu(false);
      onClose();
    } catch (e) {
      setDangLuu(false);
      Alert.alert('Không lưu được', e.message || 'Vui lòng thử lại.');
    }
  };

  const nhom = (mau, t, phu) => (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', marginTop: 18 }}>
      <Text style={{ fontSize: 15, fontWeight: '800', color: '#1b1f1d' }}><Text style={{ color: mau }}>● </Text>{t}</Text>
      {phu ? <Text style={{ fontSize: 12, color: '#8a929a', marginLeft: 6 }}>{phu}</Text> : null}
    </View>
  );
  // Ô sửa: nhãn bên trái, ô số + đơn vị bên phải
  const oSua = (ten, giaTri, onDoi, donVi, noiBat, rong) => (
    <View key={ten} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 7, paddingHorizontal: 10, borderWidth: noiBat ? 1.5 : 0.5, borderColor: noiBat ? '#0b6e99' : '#dee2e6', borderRadius: 8, marginTop: 6, backgroundColor: '#ffffff' }}>
      <Text style={{ flex: 1, fontSize: 13, color: '#333333' }}>{ten}</Text>
      <OSo giaTri={giaTri} onDoi={onDoi} coThe={coThe} rong={rong || 62} />
      <Text style={{ width: 62, fontSize: 11.5, color: '#777777', marginLeft: 6 }}>{donVi}</Text>
    </View>
  );
  const KIEU_KHUNG = {
    nai: { vien: '#D85A30', nen: '#FFF4EF', chu: '#712B13' },
    heo: { vien: '#1D9E75', nen: '#EEFAF5', chu: '#085041' },
  };
  const khungSua = (loai, pct, tieuDe, onDong, children) => {
    const k = KIEU_KHUNG[loai];
    return (
      <View style={{ borderWidth: 2, borderColor: k.vien, borderRadius: 12, padding: 10, marginTop: 12, backgroundColor: k.nen }}>
        {/* Mũi tên chỉ lên khúc đang sửa */}
        <View style={{ position: 'absolute', top: -8, left: `${Math.min(94, Math.max(4, pct))}%`, marginLeft: -7, width: 14, height: 14, backgroundColor: k.nen, borderLeftWidth: 2, borderTopWidth: 2, borderColor: k.vien, transform: [{ rotate: '45deg' }] }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 2 }}>
          <Text style={{ flex: 1, fontSize: 14, fontWeight: '900', color: k.chu }} numberOfLines={1}>{tieuDe}</Text>
          <TouchableOpacity onPress={onDong} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 14, backgroundColor: '#ffffff', borderWidth: 1, borderColor: k.vien }}>
            <Text style={{ fontSize: 12, fontWeight: '800', color: k.chu }}>✕ Xong</Text>
          </TouchableOpacity>
        </View>
        {children}
      </View>
    );
  };
  // Mỗi lúc chỉ mở 1 bảng sửa; mở xong tự cuộn để thấy dải màu + bảng sửa
  const chonKhuc = (nhomChon, ma) => {
    setChonNai(nhomChon === 'nai' ? ma : null);
    setChonNuoi(nhomChon === 'nuoi' ? ma : null);
    setChonHeo(nhomChon === 'heo' ? ma : null);
    if (ma !== null && viTri.current[nhomChon] !== undefined) {
      setTimeout(() => { if (cuonRef.current) cuonRef.current.scrollTo({ y: Math.max(0, viTri.current[nhomChon] - 40), animated: true }); }, 80);
    }
  };
  const ghiViTri = (nhomChon) => (e) => { viTri.current[nhomChon] = e.nativeEvent.layout.y; };
  const goiY = (t) => <Text style={{ fontSize: 11.5, color: '#8a929a', marginTop: 6 }}>{t}</Text>;

  // ---- Nái bầu: dải 114 ngày ----
  const spd = so(nhap.sauPhoiDen), ptt = so(nhap.phatTrienTu);
  const moc = spd >= 1 && ptt > spd + 1 && ptt <= NGAY_DE;
  const khucNai = [
    { ma: 'sauPhoi', ten: 'Sau phối', rong: moc ? spd : 30 },
    { ma: 'mangThai', ten: 'Mang thai', rong: moc ? ptt - spd - 1 : 54 },
    { ma: 'phatTrienThai', ten: 'P.triển thai', rong: moc ? NGAY_DE - ptt + 1 : 30 },
  ].map((k, i) => ({ ...k, nen: MAU.nai.khuc[i], chu: MAU.nai.chu[i] }));
  const suaNai = (pct) => {
    const k = khucNai.find((x) => x.ma === chonNai);
    return khungSua('nai', pct, k.ten, () => chonKhuc('nai', null), <>
      {oSua('Lượng cám', nhap.nai[chonNai], (t) => sua((m) => { m.nai[chonNai] = sach(t); }), 'kg/con/ngày')}
      {chonNai === 'sauPhoi' && oSua('Từ ngày 1 đến ngày', nhap.sauPhoiDen, (t) => sua((m) => { m.sauPhoiDen = soNguyen(t); }), 'ngày', false, 52)}
      {chonNai === 'mangThai' && goiY(moc ? `Ngày ${spd + 1} đến ngày ${ptt - 1}, tự tính theo mốc của 2 khúc bên cạnh.` : 'Mốc ngày chưa hợp lệ.')}
      {chonNai === 'phatTrienThai' && oSua('Từ ngày (đến lúc đẻ)', nhap.phatTrienTu, (t) => sua((m) => { m.phatTrienTu = soNguyen(t); }), 'ngày', false, 52)}
    </>);
  };

  // ---- Nái nuôi con: dải từ đẻ đến cai sữa ----
  const ndd = so(nhap.nuoiDauDen), nct = so(nhap.nuoiCuoiTu), ncs = so(nhap.ngayCaiSua);
  const mocNuoi = ndd >= 1 && nct > ndd + 1 && nct <= ncs;
  const khucNuoi = [
    { ma: 'nuoi1', ten: 'Mới đẻ', rong: mocNuoi ? ndd : 3 },
    { ma: 'nuoi2', ten: 'Tăng dần', rong: mocNuoi ? nct - ndd - 1 : 7 },
    { ma: 'nuoi3', ten: 'Cao điểm', rong: mocNuoi ? ncs - nct + 1 : 16 },
  ].map((k, i) => ({ ...k, nen: MAU.nai.khuc[i], chu: MAU.nai.chu[i] }));
  const suaNuoi = (pct) => {
    const k = khucNuoi.find((x) => x.ma === chonNuoi);
    return khungSua('nai', pct, k.ten, () => chonKhuc('nuoi', null), <>
      {oSua('Lượng cám', nhap.nai[chonNuoi], (t) => sua((m) => { m.nai[chonNuoi] = sach(t); }), 'kg/con/ngày')}
      {chonNuoi === 'nuoi1' && oSua('Từ ngày 1 đến ngày', nhap.nuoiDauDen, (t) => sua((m) => { m.nuoiDauDen = soNguyen(t); }), 'ngày', false, 52)}
      {chonNuoi === 'nuoi2' && goiY(mocNuoi ? `Ngày ${ndd + 1} đến ngày ${nct - 1}, tự tính theo mốc của 2 khúc bên cạnh.` : 'Mốc ngày chưa hợp lệ.')}
      {chonNuoi === 'nuoi3' && oSua('Từ ngày (đến cai sữa)', nhap.nuoiCuoiTu, (t) => sua((m) => { m.nuoiCuoiTu = soNguyen(t); }), 'ngày', false, 52)}
    </>);
  };

  // ---- Heo thịt: dải cân nặng ----
  const kgCai = so(nhap.kgCaiSua), kgX = so(nhap.kgXuat);
  const dmTam = { ngayCaiSua: so(nhap.ngayCaiSua), tuanXuatBan: so(nhap.tuanXuatBan), kgCaiSua: kgCai, kgXuat: kgX };
  const hopLe = kgX > kgCai && dmTam.tuanXuatBan * 7 > dmTam.ngayCaiSua;
  const khucHeo = nhap.heoThit.map((b, i) => {
    const tu = i ? so(nhap.heoThit[i - 1].denKg) : kgCai;
    return { ma: String(i), ten: String(b.ten || '').trim() || `GĐ ${i + 1}`, rong: Math.max(1, so(b.denKg) - tu), nen: MAU.heo.khuc[i % 6], chu: MAU.heo.chu[i % 6], tu };
  });
  const suaHeo = (pct) => {
    const i = Number(chonHeo); const b = nhap.heoThit[i]; const k = khucHeo[i];
    if (!b) return null;
    const tuanTu = hopLe ? (i ? tuanKhiDat(dmTam, k.tu) : Math.floor(dmTam.ngayCaiSua / 7) + 1) : null;
    const tuanDen = hopLe ? tuanKhiDat(dmTam, so(b.denKg)) : null;
    return khungSua('heo', pct, k.ten, () => chonKhuc('heo', null), <>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 }}>
        <TextInput value={b.ten} editable={coThe} placeholder="Tên cám (VD: Cám Heo Con)" placeholderTextColor="#adb5bd"
          onChangeText={(t) => sua((m) => { m.heoThit[i].ten = t; })}
          style={{ flex: 1, height: 36, borderWidth: 1, borderColor: coThe ? '#ffd3b6' : '#e9ecef', borderRadius: 6, paddingHorizontal: 8, fontSize: 14, fontWeight: '800', color: '#111111', backgroundColor: '#ffffff' }} />
        {coThe && nhap.heoThit.length > 1 && (
          <TouchableOpacity onPress={() => { sua((m) => { m.heoThit.splice(i, 1); }); chonKhuc('heo', null); }} style={{ paddingHorizontal: 10, paddingVertical: 8 }}>
            <Text style={{ fontSize: 12.5, color: '#dc2626', fontWeight: '700' }}>Xóa</Text>
          </TouchableOpacity>
        )}
      </View>
      {oSua(i ? `Từ ${k.tu} kg đến` : 'Sau cai sữa đến', b.denKg, (t) => sua((m) => { m.heoThit[i].denKg = sach(t); }), 'kg', false, 56)}
      {oSua('Lượng cám', b.kg, (t) => sua((m) => { m.heoThit[i].kg = sach(t); }), 'kg/con/ngày')}
      {tuanTu && tuanDen ? goiY(`Ước tính heo ở giai đoạn này khoảng tuần ${tuanTu}–${tuanDen}.`) : null}
    </>);
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: '#f6f7f9', paddingTop: Platform.OS === 'ios' ? 50 : 20 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 10, borderBottomWidth: 0.5, borderColor: '#e9ecef', backgroundColor: '#ffffff' }}>
          <Text style={{ fontSize: 17, fontWeight: 'bold', color: '#111111' }}>Định mức cám của trại</Text>
          <TouchableOpacity onPress={onClose} style={{ padding: 6 }}>
            <Text style={{ fontSize: 15, color: '#e65100', fontWeight: 'bold' }}>Đóng ✕</Text>
          </TouchableOpacity>
        </View>
        <ScrollView ref={cuonRef} contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
          <Text style={{ fontSize: 12, color: '#6c757d', lineHeight: 18 }}>
            Số có sẵn là số tham khảo chung. Nhập theo định mức trại bạn đang dùng.
            {coThe ? '' : '\n🔒 Chỉ chủ trại được sửa định mức.'}
          </Text>

          {nhom(MAU.nai.cham, 'Nái bầu', `${NGAY_DE} ngày`)}
          <View onLayout={ghiViTri('nai')}>
            <DaiKhuc khuc={khucNai} chon={chonNai} onChon={(ma) => chonKhuc('nai', ma)} banSua={suaNai} mocDuoi={moc ? ['ngày 1', `${spd + 1}`, `${ptt} → đẻ`] : ['', '', '']} />
          </View>
          {!chonNai && goiY('Chạm vào khúc màu để sửa lượng cám và mốc ngày.')}
          {oSua('Chờ phối / hậu bị', nhap.nai.choPhoi, (t) => sua((m) => { m.nai.choPhoi = sach(t); }), 'kg/con/ngày')}

          {nhom(MAU.nai.cham, 'Nái nuôi con', `${so(nhap.ngayCaiSua) || '?'} ngày đến cai sữa`)}
          <View onLayout={ghiViTri('nuoi')}>
            <DaiKhuc khuc={khucNuoi} chon={chonNuoi} onChon={(ma) => chonKhuc('nuoi', ma)} banSua={suaNuoi} mocDuoi={mocNuoi ? ['ngày 1', `${ndd + 1}`, `${nct} → cai`] : ['', '', '']} />
          </View>
          {!chonNuoi && goiY('Chạm vào khúc màu để sửa lượng cám và mốc ngày.')}

          {nhom(MAU.heo.cham, 'Heo con và heo thịt', hopLe ? `${kgCai} → ${kgX} kg` : '')}
          {oSua('Xuất chuồng ở tuần tuổi', nhap.tuanXuatBan, (t) => sua((m) => { m.tuanXuatBan = soNguyen(t); }), 'tuần')}
          {oSua('Cân nặng lúc xuất chuồng', nhap.kgXuat, (t) => sua((m) => { m.kgXuat = sach(t); }), 'kg/con')}
          {goiY('Nhập 2 dòng xuất chuồng theo trại bạn để tính lượng cám chính xác hơn.')}
          <View onLayout={ghiViTri('heo')}>
            <DaiKhuc khuc={khucHeo} chon={chonHeo} onChon={(ma) => chonKhuc('heo', ma)} banSua={suaHeo} moiHang={3} mocDuoi={khucHeo.map((k, i) => `${k.tu} → ${nhap.heoThit[i].denKg} kg`)} />
          </View>
          {chonHeo === null && goiY('Chạm vào khúc màu để sửa tên cám, cân nặng và lượng cám.')}
          {coThe && (
            <TouchableOpacity
              onPress={() => { const cuoi = nhap.heoThit[nhap.heoThit.length - 1]; sua((m) => { m.heoThit.push({ ten: '', denKg: String(so(cuoi?.denKg) + 10), kg: cuoi ? cuoi.kg : '0' }); }); chonKhuc('heo', String(nhap.heoThit.length)); }}
              style={{ alignSelf: 'flex-start', paddingVertical: 8, paddingHorizontal: 2 }}>
              <Text style={{ fontSize: 12.5, color: '#0b6e99', fontWeight: 'bold' }}>+ Thêm giai đoạn</Text>
            </TouchableOpacity>
          )}

          {nhom('#868e96', 'Thông số khác')}
          {oSua('Số ngày nuôi con đến cai sữa', nhap.ngayCaiSua, (t) => sua((m) => { m.ngayCaiSua = soNguyen(t); }), 'ngày')}
          {oSua('Từ cai sữa đến phối lại', nhap.ngayChoPhoi, (t) => sua((m) => { m.ngayChoPhoi = soNguyen(t); }), 'ngày')}
          {oSua('Cân nặng lúc cai sữa', nhap.kgCaiSua, (t) => sua((m) => { m.kgCaiSua = sach(t); }), 'kg/con')}
          {oSua('Tập ăn từ ngày tuổi', nhap.tapAnTu, (t) => sua((m) => { m.tapAnTu = soNguyen(t); }), 'ngày', false, 52)}
          {oSua('Tập ăn khi còn theo mẹ', nhap.tapAnKg, (t) => sua((m) => { m.tapAnKg = sach(t); }), 'kg/con/ngày')}
          {oSua('Khối lượng 1 bao cám', nhap.kgMoiBao, (t) => sua((m) => { m.kgMoiBao = sach(t); }), 'kg')}
          {oSua('Cỡ xe cám hay đặt (trống nếu mua bao)', nhap.tanMoiXe, (t) => sua((m) => { m.tanMoiXe = sach(t); }), 'tấn')}

          {coThe && (
            <TouchableOpacity onPress={luu} disabled={dangLuu}
              style={{ backgroundColor: dangLuu ? '#f4a261' : '#e65100', paddingVertical: 13, borderRadius: 10, alignItems: 'center', marginTop: 22 }}>
              <Text style={{ color: '#ffffff', fontWeight: 'bold', fontSize: 15 }}>{dangLuu ? 'ĐANG LƯU...' : 'LƯU ĐỊNH MỨC'}</Text>
            </TouchableOpacity>
          )}
          {coThe && (
            <TouchableOpacity
              onPress={() => Alert.alert('Đặt lại mặc định', 'Đưa các ô về số tham khảo mặc định? (Bấm Lưu để áp dụng)', [
                { text: 'Hủy', style: 'cancel' },
                { text: 'Đặt lại', onPress: () => { setNhap(tuDinhMuc(DINH_MUC_MAC_DINH)); setChonNai(null); setChonHeo(null); setChonNuoi(null); } },
              ])}
              style={{ paddingVertical: 12, alignItems: 'center' }}>
              <Text style={{ fontSize: 12.5, color: '#6c757d' }}>Đặt lại số mặc định</Text>
            </TouchableOpacity>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export default function KhoiDuKienCam({ danhSachLichSu, danhSachMaTai, dataHeoThit }) {
  const maTrai = layMaTrai();
  const [dinhMucLuu, setDinhMucLuu] = useState(null);
  const [daCoDinhMuc, setDaCoDinhMuc] = useState(false);
  const [ky, setKy] = useState('HOM_NAY');
  const [moCaiDat, setMoCaiDat] = useState(false);

  useEffect(() => {
    if (!maTrai) return;
    const huy = onSnapshot(doc(db, 'Dinh_Muc_Cam', maTrai),
      (snap) => { setDinhMucLuu(snap.exists() ? snap.data() : null); setDaCoDinhMuc(snap.exists()); },
      (loi) => console.log('Đọc định mức cám lỗi:', loi));
    return () => huy();
  }, [maTrai]);

  const dinhMuc = useMemo(() => ghepDinhMuc(dinhMucLuu), [dinhMucLuu]);
  useEffect(() => { global.__pigvnDinhMuc = dinhMuc; }, [dinhMuc]); // cho chữ gợi ý kg ở form Nhập heo
  const soNai = (Array.isArray(global.danhSachCapNhatTrangThai) && global.danhSachCapNhatTrangThai.length) ? global.danhSachCapNhatTrangThai : danhSachMaTai;
  const kq = useMemo(() => {
    const { tu, den } = tinhKy(ky);
    return tinhDuKienCam({ danhSachLichSu, soNai, dataHeoThit, dinhMuc, tu, den });
  }, [danhSachLichSu, soNai, dataHeoThit, dinhMuc, ky]);
  const bao = dinhMuc.kgMoiBao;
  const homNay = ky === 'HOM_NAY';
  const kgNgay = kq.soNgay > 0 ? kq.tong / kq.soNgay : 0;
  const kgXe = (Number(dinhMuc.tanMoiXe) || 0) * 1000;
  const tanXe = String(dinhMuc.tanMoiXe).replace('.', ',');
  // Cám heo (gồm cả tập ăn) theo tên cám, đúng thứ tự giai đoạn
  const thuTu = (t) => (t === 'Tập ăn' ? -1 : dinhMuc.heoThit.findIndex((b) => tenDong(b) === t));
  const chipHeo = Object.entries(kq.theoCam).filter(([, k]) => k > 0).sort((x, y) => thuTu(x[0]) - thuTu(y[0]));

  return (
    <View style={{ marginBottom: 20, backgroundColor: '#ffffff', borderRadius: 14, borderWidth: 1, borderColor: '#e9ecef', padding: 14 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
        <Text style={{ fontSize: 15, fontWeight: '800', color: '#1b1f1d' }}>🌾 Dự kiến cám</Text>
        <TouchableOpacity onPress={() => setMoCaiDat(true)} style={{ paddingHorizontal: 8, paddingVertical: 4 }}>
          <Text style={{ fontSize: 12.5, fontWeight: 'bold', color: '#0b6e99' }}>⚙️ Định mức</Text>
        </TouchableOpacity>
      </View>

      <View style={{ flexDirection: 'row', backgroundColor: '#f1f3f5', borderRadius: 8, padding: 3 }}>
        {KY.map((k) => {
          const bat = ky === k.ma;
          return (
            <TouchableOpacity key={k.ma} onPress={() => setKy(k.ma)} activeOpacity={0.7}
              style={{ flex: 1, paddingVertical: 7, borderRadius: 6, alignItems: 'center', backgroundColor: bat ? '#ffffff' : 'transparent', borderWidth: bat ? 0.5 : 0, borderColor: '#dee2e6' }}>
              <Text style={{ fontSize: 12, fontWeight: bat ? '800' : '600', color: bat ? '#1b1f1d' : '#6c757d' }}>{k.ten}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {!daCoDinhMuc && (
        <TouchableOpacity onPress={() => setMoCaiDat(true)} style={{ backgroundColor: '#fff8e1', borderRadius: 8, padding: 8, marginTop: 10 }}>
          <Text style={{ fontSize: 11.5, color: '#8d6e00' }}>
            ⓘ Đang dùng định mức tham khảo chung. {laChuTrai() ? 'Bấm để nhập định mức của trại bạn.' : 'Chủ trại nên nhập định mức của trại.'}
          </Text>
        </TouchableOpacity>
      )}

      {/* Số tổng: số bao to ở trên, kg ở dưới */}
      <View style={{ alignItems: 'center', marginTop: 14, marginBottom: 10 }}>
        <Text style={{ fontSize: 12, color: '#6c757d' }}>{homNay ? 'Tổng cám hôm nay' : `Tổng dự kiến ${kq.soNgay} ngày`}</Text>
        <Text style={{ fontSize: 30, fontWeight: '900', color: '#1b1f1d', marginTop: 2 }}>{soBao(kq.tong, bao)} bao</Text>
        <Text style={{ fontSize: 13, color: '#6c757d' }}>{dinhDang(kq.tong)} kg · bao {bao} kg</Text>
        {!homNay && kgNgay > 0 ? <Text style={{ fontSize: 12, color: '#6c757d', marginTop: 2 }}>Bình quân {(kgNgay / bao).toFixed(1).replace('.', ',')} bao/ngày</Text> : null}
      </View>

      {kgXe > 0 && kgNgay > 0 ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff4d6', borderRadius: 8, paddingVertical: 8, paddingHorizontal: 10, marginBottom: 10 }}>
          <Text style={{ fontSize: 16, marginRight: 8 }}>🚚</Text>
          <Text style={{ flex: 1, fontSize: 13, color: '#7a5200' }}>
            1 xe {tanXe} tấn đủ dùng <Text style={{ fontWeight: '900' }}>~{Math.floor(kgXe / kgNgay)} ngày</Text>
            {!homNay && kq.tong > 0 ? ` · cần ~${(kq.tong / kgXe).toFixed(1).replace('.', ',')} xe` : ''}
          </Text>
        </View>
      ) : null}

      <DongNhom ten="Nái bầu" mau={MAU.nai.cham} kg={kq.nai.choPhoi + kq.nai.sauPhoi + kq.nai.mangThai + kq.nai.phatTrienThai} bao={bao} />
      <DongNhom ten="Nái nuôi con" mau={MAU.nai.cham} kg={kq.nai.nuoi1 + kq.nai.nuoi2 + kq.nai.nuoi3} bao={bao} />
      <DongNhom ten="Heo con và heo thịt" mau={MAU.heo.cham} kg={kq.tongHeo} bao={bao} chip={chipHeo} />


      <ManHinhDinhMuc visible={moCaiDat} onClose={() => setMoCaiDat(false)} dinhMuc={dinhMuc} maTrai={maTrai} />
    </View>
  );
}