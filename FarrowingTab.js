import React, { useState } from 'react';
import { View, Text, TextInput, FlatList, TouchableOpacity, Modal, ScrollView, Platform, Alert, Keyboard } from 'react-native';
import BangViecChuongDe, { useViecChuongDe, DaiViecO, ModalViecO, DanhSachViecO, MAU_O_VIEC } from './ViecChuongDe'; // 🐷 việc chuồng đẻ
import { TomTatHaoHut, ModalNhapHao, ModalCongThem, ModalChiTietHao, chuGhep } from './HaoHutHeoCon'; // 🐖 hao hụt / ghép bầy heo con

// 🙈 Tạm ẩn phần việc chuồng đẻ (ô việc trên thẻ nái, Bảng việc chuồng đẻ, tab Việc chuồng đẻ). Đổi thành true để hiện lại.
const HIEN_VIEC_CHUONG_DE = false;

const FarrowingTab = ({
  currentTab,
  styles,
  formatVNDate,
  parseToDateObject,
  searchTxtTab4, setSearchTxtTab4,
  danhSachLichSu,
  danhSachMaTai,
  handleMoModalCaiSuaNhanh,
  handleXemChiTietHeo, // 🐖 mở thẻ nái (Sổ tai)
  cauHinhVacXin,
  userEmail,
  duViec: duViecNgoai,
}) => {
  // 🐷 Việc chuồng đẻ: gọi TRƯỚC lệnh "return null" (hook phải chạy mỗi lần vẽ)
  const duViec = duViecNgoai; // 📡 dữ liệu chuồng đẻ đọc 1 lần ở App.js (dùng chung với báo cáo Heo thịt)
  const [naiDangMo, setNaiDangMo] = useState(null);   // ổ đang mở cửa sổ việc
  const [moBangViec, setMoBangViec] = useState(false); // bảng việc toàn chuồng đẻ
  const [moHao, setMoHao] = useState(null);       // ổ đang nhập hao hụt
  const [moGhep, setMoGhep] = useState(null);     // ổ đang ghép bầy
  const [moChiTiet, setMoChiTiet] = useState(null); // ổ đang xem chi tiết hao hụt
  const [naiChiTiet, setNaiChiTiet] = useState(null); // nái đang mở cửa sổ chi tiết
  const [boLoc, setBoLoc] = useState('TAT_CA');
  if (currentTab !== 'heo_de') return null;

  // ===== Danh sách nái đang nuôi con (giữ nguyên cách lấy & sắp xếp như cũ: đẻ trước nằm trên) =====
  const dsDangDe = (() => {
          const danhSachGoc = Array.isArray(global.danhSachCapNhatTrangThai) ? global.danhSachCapNhatTrangThai : [];

          // 1. Lọc trọn vẹn những con nái thực tế ĐANG ĐẺ nuôi con ngoài chuồng
          const mangNuoiConThucTe = danhSachGoc.length > 0 
            ? danhSachGoc.filter(heo => {
                const maTaiInHoa = heo.maTai ? heo.maTai.toString().toUpperCase().trim() : "";
                const trangThaiHienTaiCuaApp = heo.trangThaiDienThoai || "";

                const skCaiSuaMoiNhat = Array.isArray(danhSachLichSu)
                  ? danhSachLichSu.find(i => i && i.maTai && i.maTai.toString().toUpperCase().trim() === maTaiInHoa && i.suKien === "Cai Sữa" && i.actionType !== "delete")
                  : null;
                const trangThaiMang = skCaiSuaMoiNhat ? skCaiSuaMoiNhat.syncStatus : "";

                if (trangThaiHienTaiCuaApp === "Cai Sữa" && trangThaiMang === "waiting") return true;
                if (trangThaiHienTaiCuaApp === "Cai Sữa" || trangThaiHienTaiCuaApp === "Thải") return false;

                const trangThaiGocTuSheet = heo.trangThaiCotH ? heo.trangThaiCotH.toString().trim().normalize("NFC") : "";
                if (trangThaiGocTuSheet === "Cai Sữa" || trangThaiGocTuSheet === "Thải") return false;

                return trangThaiHienTaiCuaApp === "Đẻ" || trangThaiGocTuSheet === "Đẻ";
              })
            : (Array.isArray(danhSachMaTai) ? danhSachMaTai.filter(h => h && h.trangThaiCotH === "Đẻ") : []);

          // 2. Map thông tin sơ sinh - ĐÃ VÁ: Đảo trục thời gian bốc lứa mới nhất
          const mangDangDeChoList = mangNuoiConThucTe.map((nai, index) => {
            const maTaiInHoa = nai.maTai ? nai.maTai.toString().toUpperCase().trim() : "";
            
            // Lọc nhật ký đẻ của riêng con nái này
            const mangLichSuDe = Array.isArray(danhSachLichSu) 
              ? danhSachLichSu.filter(i => i && i.maTai && i.maTai.toString().toUpperCase().trim() === maTaiInHoa && i.suKien === "Đẻ" && i.actionType !== "delete") 
              : [];
            
            // 🧠 SỬA CHÍ MẠNG: Sắp xếp giảm dần (Mới nhất lên đầu) dựa trên ID (Thời gian nhập timestamp) 
            // Hoặc dựa trên toán tử so sánh Date để ca vừa gõ hôm nay vọt phốc lên vị trí Index 0
            mangLichSuDe.sort((a, b) => {
              const timeA = parseToDateObject(a.ngay) ? parseToDateObject(a.ngay).getTime() : 0;
              const timeB = parseToDateObject(b.ngay) ? parseToDateObject(b.ngay).getTime() : 0;
              if (timeB !== timeA) return timeB - timeA; // Mới xếp trước, Cũ xếp sau
              return (b.id || "").toString().localeCompare((a.id || "").toString());
            });

            // Giờ bốc phần tử số 0 chắc chắn sẽ ăn trọn lứa mới nhất vừa gõ!
            const skDeMoiNhat = mangLichSuDe.length > 0 ? mangLichSuDe[0] : null;

            return {
              id: "RAM_DE_" + (nai.id || index),
              maTai: nai.maTai,
              giong: nai.giong || "---",
              luaDe: skDeMoiNhat ? (skDeMoiNhat.lua || nai.lua || "---") : (nai.lua || "---"),
              trangThaiHienTai: nai.trangThaiDienThoai,
              ngayDe: nai.ngayDeDongThoiGianThuc || (skDeMoiNhat ? skDeMoiNhat.ngay : "---"),
              soHeoCon: skDeMoiNhat ? String(skDeMoiNhat.soHeo) : (nai.soHeoCon || "0"),
              khoThai: skDeMoiNhat ? String(skDeMoiNhat.khoThai) : (nai.khoThai || "0"),
              coiCoc: skDeMoiNhat ? String(skDeMoiNhat.coiCoc) : (nai.coiCoc || "0"),
              chetNgop: skDeMoiNhat ? String(skDeMoiNhat.chetNgop) : (nai.chetNgop || "0"),
              chonNuoi: skDeMoiNhat ? String(skDeMoiNhat.chonNuoi) : (nai.chonNuoi || "0"),
              ghiChuDe: skDeMoiNhat ? skDeMoiNhat.ghiChu : (nai.ghiChuDe || "")
            };
          });

          // 3. Sắp xếp hiển thị ngoài màn hình danh sách: Cũ lên trước để công nhân thấy lịch cai sữa sớm
          mangDangDeChoList.sort((a, b) => {
            const timeA = parseToDateObject(a.ngayDe) ? parseToDateObject(a.ngayDe).getTime() : 0;
            const timeB = parseToDateObject(b.ngayDe) ? parseToDateObject(b.ngayDe).getTime() : 0;
            if (timeA === 0) return 1;
            if (timeB === 0) return -1;
            return timeA - timeB; 
          });

          // Trả về ĐỦ danh sách (số liệu tổng không đổi khi tìm); lọc theo ô tìm ở dsHien
          return mangDangDeChoList.filter(i => i && i.maTai);
  })();
  const thongTinO = (item) => {
    const nai = duViec.naiTuThe(item.maTai);
    const so = nai ? duViec.soConCuaO(nai) : null;
    const tts = nai ? duViec.cot.map((c) => duViec.trangThai(nai, c)) : [];
    return { nai, so, tts, canLam: tts.filter((t) => t === 'homNay' || t === 'tre').length, tre: tts.filter((t) => t === 'tre').length };
  };
  const soNgayNuoi = (item) => {
    const dDe = parseToDateObject(item.ngayDe); if (!dDe) return 0;
    const dNay = new Date(); dNay.setHours(0, 0, 0, 0); const d0 = new Date(dDe); d0.setHours(0, 0, 0, 0);
    return Math.max(0, Math.floor((dNay - d0) / 86400000));
  };
  const BO_LOC = {
    TAT_CA: () => true,
    CO_VIEC: (it) => thongTinO(it).canLam > 0,
    SAP_CAI: (it) => soNgayNuoi(it) >= 18,
    CO_HAO: (it) => { const t = thongTinO(it); return !!(t.so && (t.so.hao > 0 || t.so.ghep !== 0)); },
  };
  const tuKhoa = String(searchTxtTab4 || '').trim().toLowerCase();
  const khopTim = (i) => !tuKhoa || String(i.maTai).toLowerCase().includes(tuKhoa);
  const dsHien = dsDangDe.filter(khopTim).filter(BO_LOC[boLoc] || BO_LOC.TAT_CA);
  // Gợi ý mã tai khi đang gõ (ẩn khi đã chọn đúng 1 mã)
  const goiY = tuKhoa ? dsDangDe.filter(khopTim).slice(0, 8) : [];
  const hienGoiY = goiY.length > 0 && !(goiY.length === 1 && String(goiY[0].maTai).toLowerCase() === tuKhoa);
  const tong = dsDangDe.reduce((t, it) => {
    const so = thongTinO(it).so;
    t.ss += Number(it.soHeoCon) || 0; t.nuoi += Number(it.chonNuoi) || 0;
    t.con += so ? so.conLai : (Number(it.chonNuoi) || 0); t.hao += so ? so.hao : 0;
    return t;
  }, { ss: 0, nuoi: 0, con: 0, hao: 0 });
  const demLoc = (k) => dsDangDe.filter(BO_LOC[k]).length;
  const soViecCanLam = (() => {
    let n = 0;
    duViec.dsNai.forEach((nai) => duViec.cot.forEach((c) => { const t = duViec.trangThai(nai, c); if (t === 'homNay' || t === 'tre') n++; }));
    return n;
  })();

  // Thẻ tổng nằm đầu danh sách -> vuốt lên thì trôi theo, nhường chỗ cho thẻ nái
  const theTong = (
    <View>
      <View style={{ marginTop: 6, marginBottom: 2, backgroundColor: '#ffffff', borderRadius: 12, borderWidth: 1, borderColor: '#e3e7ec', overflow: 'hidden' }}>
        <View style={{ flexDirection: 'row', paddingVertical: 10 }}>
          {[
            [String(dsDangDe.length), 'Nái đẻ', '#1b1f1d'],
            [String(tong.con), 'Heo con còn', '#1b1f1d'],
            [tong.hao ? `${tong.hao} · ${(tong.nuoi ? (tong.hao / tong.nuoi) * 100 : 0).toFixed(1).replace('.', ',')}%` : '0', 'Hao theo mẹ', tong.hao ? '#b42318' : '#1b1f1d'],
            [dsDangDe.length ? (Math.round((tong.con / dsDangDe.length) * 10) / 10).toString().replace('.', ',') : '0', 'Dự kiến cai/nái', '#1f6f4a'],
          ].map(([gt, nhan, mau], i) => (
            <View key={i} style={{ flex: 1, alignItems: 'center', borderLeftWidth: i ? 1 : 0, borderLeftColor: '#eef0f3', paddingHorizontal: 2 }}>
              <Text style={{ fontSize: 16, fontWeight: '900', color: mau }} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{gt}</Text>
              <Text style={{ fontSize: 10.5, color: '#6c757d', marginTop: 1 }} numberOfLines={1}>{nhan}</Text>
            </View>
          ))}
        </View>
        {HIEN_VIEC_CHUONG_DE && duViec.cot.length > 0 && (
          <TouchableOpacity activeOpacity={0.7} onPress={() => setMoBangViec(true)}
            style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 9, paddingHorizontal: 12, borderTopWidth: 1, borderTopColor: '#eef0f3' }}>
            <Text style={{ flex: 1, fontSize: 13, fontWeight: '800', color: '#1b1f1d' }}>📋 Bảng việc chuồng đẻ</Text>
            <Text style={{ fontSize: 12.5, fontWeight: '800', color: soViecCanLam ? '#c2410c' : '#1f6f4a' }}>{soViecCanLam ? `${soViecCanLam} việc cần làm ›` : 'Đã xong ›'}</Text>
          </TouchableOpacity>
        )}
      </View>

    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: '#f2f4f7' }}>
      {/* 🔎 Danh sách gợi ý mã tai, nổi ngay dưới ô tìm kiếm */}
      {hienGoiY && (
        <View style={{ position: 'absolute', top: 0, left: 12, right: 12, zIndex: 50, elevation: 8, backgroundColor: '#ffffff', borderRadius: 12, borderWidth: 1, borderColor: '#f3d3bd', shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, overflow: 'hidden' }}>
          {goiY.map((it, i) => {
            const t = thongTinO(it);
            return (
              <TouchableOpacity key={it.id} activeOpacity={0.6}
                onPress={() => { setSearchTxtTab4(String(it.maTai)); Keyboard.dismiss(); }}
                style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 14, borderTopWidth: i ? 1 : 0, borderTopColor: '#f1f3f5' }}>
                <Text style={{ fontSize: 14, color: '#adb5bd', marginRight: 10 }}>🔍</Text>
                <Text style={{ flex: 1, fontSize: 15, fontWeight: '800', color: '#1b1f1d' }} numberOfLines={1}>{it.maTai}</Text>
                <Text style={{ fontSize: 12, color: '#6c757d' }}>{soNgayNuoi(it)} ngày · còn {t.so ? t.so.conLai : (Number(it.chonNuoi) || 0)} con</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      )}
      {/* Bảng việc toàn chuồng đẻ (tick theo cột / theo nhóm) */}
      <Modal visible={moBangViec} animationType="slide" onRequestClose={() => setMoBangViec(false)}>
        <View style={{ flex: 1, backgroundColor: '#f5f6f3', paddingTop: 44 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingBottom: 6 }}>
            <Text style={{ flex: 1, fontSize: 18, fontWeight: '900', color: '#1b1f1d' }}>Việc chuồng đẻ</Text>
            <TouchableOpacity onPress={() => setMoBangViec(false)} style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8, backgroundColor: '#e9ecef' }}>
              <Text style={{ fontWeight: 'bold', color: '#495057' }}>Đóng</Text>
            </TouchableOpacity>
          </View>
          <BangViecChuongDe du={duViec} />
        </View>
      </Modal>

      {/* Cửa sổ việc của 1 ổ */}
      {naiDangMo && <ModalViecO du={duViec} nai={naiDangMo} onClose={() => setNaiDangMo(null)} />}
      {moHao && <ModalNhapHao du={duViec} nai={moHao} onClose={() => setMoHao(null)} />}
      {moGhep && <ModalCongThem du={duViec} nai={moGhep} onClose={() => setMoGhep(null)} />}
      {moChiTiet && <ModalChiTietHao du={duViec} nai={moChiTiet} onClose={() => setMoChiTiet(null)} />}
      
      {/* ===== DANH SÁCH GỌN: mỗi nái 1 dòng, chạm để mở chi tiết + thao tác ===== */}
      <FlatList
        data={dsHien}
        ListHeaderComponent={theTong}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingBottom: 120, paddingTop: 4, paddingHorizontal: 12 }}
        showsVerticalScrollIndicator={true}
        initialNumToRender={12}
        ListEmptyComponent={<Text style={{ textAlign: 'center', color: '#8a929a', marginTop: 30, fontWeight: '600' }}>Không có nái nào khớp.</Text>}
        renderItem={({ item }) => {
          // Cai sữa vừa bấm, đang chờ lưu -> hiện "Đang lưu" thay cho nút
          const ma = String(item.maTai || '').toUpperCase().trim();
          const ls = Array.isArray(danhSachLichSu) ? danhSachLichSu.filter(i => i && i.maTai && String(i.maTai).toUpperCase().trim() === ma && (i.suKien === "Cai Sữa" || i.suKien === "Đẻ") && i.actionType !== "delete") : [];
          ls.sort((a, b) => (parseToDateObject(b.ngay)?.getTime() || 0) - (parseToDateObject(a.ngay)?.getTime() || 0));
          const dangLuuCai = !!(ls[0] && ls[0].suKien === "Cai Sữa" && ls[0].syncStatus === "waiting");
          return <DongNaiDe item={item} du={duViec} onMo={() => setNaiChiTiet(item)} onCaiSua={() => { const n = duViec.naiTuThe(item.maTai); handleMoModalCaiSuaNhanh({ ...item, soConConLai: n ? duViec.soConCuaO(n).conLai : (Number(item.chonNuoi) || 0) }); }} dangLuuCai={dangLuuCai} onHao={setMoHao} onGhep={setMoGhep} />;
        }}
      />

      {/* Cửa sổ chi tiết 1 nái: số liệu lứa, heo con, việc chuồng đẻ, thao tác */}
      {naiChiTiet && (
        <ModalChiTietNaiDe
          item={naiChiTiet}
          du={duViec}
          onClose={() => setNaiChiTiet(null)}
          onXemNai={(maTai) => {
            // 🐖 Mở thẻ nái (lịch sử nái) trong Sổ tai: đóng cửa sổ này trước, iPhone không chồng 2 cửa sổ
            const ma = String(maTai || '').toUpperCase().trim();
            const nai = (Array.isArray(danhSachMaTai) ? danhSachMaTai : []).find((h) => h && String(h.maTai || '').toUpperCase().trim() === ma);
            setNaiChiTiet(null);
            if (nai && typeof handleXemChiTietHeo === 'function') setTimeout(() => handleXemChiTietHeo(nai), Platform.OS === 'ios' ? 450 : 50);
          }}
          onCaiSua={() => {
            const it = naiChiTiet;
            setNaiChiTiet(null);
            // 🍏 đợi cửa sổ đóng hẳn rồi mới mở cửa sổ Cai sữa (iPhone không bị kẹt)
            setTimeout(() => handleMoModalCaiSuaNhanh(it), Platform.OS === 'ios' ? 450 : 50);
          }}
        />
      )}
    </View>
  );
};

// ===================== 1 DÒNG NÁI ĐANG NUÔI CON =====================
// Nút ở hàng cuối: chia đều bề ngang (flexBasis 0) để nút nào cũng bằng nhau
const kieuNut = { flex: 1, flexBasis: 0, minWidth: 0, paddingVertical: 8, paddingHorizontal: 4, borderRadius: 6, alignItems: 'center', justifyContent: 'center' };

const DongNaiDe = ({ item, du, onMo, onCaiSua, dangLuuCai, onHao, onGhep }) => {
  const nai = du.naiTuThe(item.maTai);
  const so = nai ? du.soConCuaO(nai) : null;
  const tts = nai ? du.cot.map((c) => du.trangThai(nai, c)) : [];
  const canLam = tts.filter((t) => t === 'homNay' || t === 'tre').length;
  const tre = tts.filter((t) => t === 'tre').length;
  const ngay = nai ? nai.tuoi : 0;
  const haoDe = (Number(item.khoThai) || 0) + (Number(item.coiCoc) || 0) + (Number(item.chetNgop) || 0);
  const conLai = so ? so.conLai : (Number(item.chonNuoi) || 0);
  const lyDo = so ? Object.entries(so.theoLyDo).map(([k, v]) => `${k} ${v}`).join(', ') : '';
  const ngayDe = (() => { const x = String(item.ngayDe || '').substring(0, 10); const m = x.match(/^(\d{2})\/(\d{2})\/\d{2}(\d{2})$/); return m ? `${m[1]}/${m[2]}/${m[3]}` : (x || '---'); })();
  const lua = item.luaDe && item.luaDe !== '---' ? `${item.luaDe} · ` : '';
  return (
    <TouchableOpacity activeOpacity={0.6} onPress={onMo}
      style={{ marginTop: 8, backgroundColor: '#ffffff', borderRadius: 12, borderWidth: 1, borderColor: '#e3e7ec', paddingVertical: 10, paddingHorizontal: 12 }}>
      {/* Hàng 1: mã tai */}
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Text style={{ flex: 1, fontSize: 17, fontWeight: '900', color: '#c2410c' }} numberOfLines={1}>{item.maTai}</Text>
        {/* Ô việc chuồng đẻ: góc phải, cạnh mã tai */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 3, maxWidth: '60%' }}>
          {HIEN_VIEC_CHUONG_DE && tts.map((t, i) => (
            <View key={i} style={{ width: 13, height: 13, borderRadius: 3, backgroundColor: MAU_O_VIEC[t].nen, borderWidth: t === 'homNay' || t === 'sot' ? 1.5 : 0, borderColor: MAU_O_VIEC[t].vien }} />
          ))}
        </View>
        <Text style={{ fontSize: 16, color: '#adb5bd', marginLeft: 6 }}>›</Text>
      </View>
      {/* Hàng 2: lứa · ngày đẻ · số ngày */}
      <Text style={{ fontSize: 12, color: '#5b625e', marginTop: 2 }} numberOfLines={1}>{lua}Đẻ {ngayDe} · <Text style={{ fontWeight: '900', color: '#1b1f1d' }}>{ngay === 0 ? 'Đẻ hôm nay' : `Đã đẻ ${ngay} ngày`}</Text></Text>
      {/* Hàng 3: 4 ô số gọn — Sơ sinh · Hao lúc đẻ · Chọn nuôi · Còn lại */}
      <View style={{ flexDirection: 'row', gap: 5, marginTop: 6 }}>
        {[
          ['Sơ sinh', Number(item.soHeoCon) || 0, '#1b1f1d', '#f8f9fa'],
          ['Hao lúc đẻ', haoDe, haoDe ? '#dc3545' : '#1b1f1d', '#f8f9fa'],
          ['Chọn nuôi', Number(item.chonNuoi) || 0, '#1b1f1d', '#f8f9fa'],
          ['Còn lại', conLai, '#1f6f4a', '#eef7f1'],
        ].map(([nhan, gt, mau, nen]) => (
          <View key={nhan} style={{ flex: 1, alignItems: 'center', paddingVertical: 5, backgroundColor: nen, borderRadius: 7 }}>
            <Text style={{ fontSize: 16, fontWeight: '900', color: mau }}>{gt}</Text>
            <Text style={{ fontSize: 10, color: '#6c757d', marginTop: 1 }} numberOfLines={1}>{nhan}</Text>
          </View>
        ))}
      </View>
      {item.ghiChuDe && String(item.ghiChuDe).trim() !== '' && String(item.ghiChuDe).trim() !== '---' ? (
        <Text style={{ fontSize: 11.5, color: '#fd7e14', fontStyle: 'italic', marginTop: 3 }} numberOfLines={2}>Ghi chú đẻ: {String(item.ghiChuDe).trim()}</Text>
      ) : null}
      {so && so.hao > 0 ? (
        <Text style={{ fontSize: 11.5, color: '#b42318', fontWeight: '700', marginTop: 2 }} numberOfLines={1}>
          Hao theo mẹ {so.hao}{lyDo ? ` (${lyDo})` : ''}
        </Text>
      ) : null}
      {so && so.ghep !== 0 ? (
        <Text style={{ fontSize: 11.5, color: '#0b6e99', fontWeight: '700', marginTop: 2 }} numberOfLines={1}>
          {so.ghep > 0 ? `Cộng thêm +${so.ghep}` : `Tách bớt ${so.ghep}`}
        </Text>
      ) : null}
      {/* Hàng cuối: 3 nút chia đều, chữ tự thu nhỏ để không tràn */}
      <View style={{ flexDirection: 'row', gap: 6, marginTop: 7 }}>
        {nai ? (
          <TouchableOpacity onPress={() => onHao(nai)} style={[kieuNut, { borderWidth: 1, borderColor: '#b42318', backgroundColor: '#ffffff' }]}>
            <Text style={{ color: '#b42318', fontWeight: 'bold', fontSize: 12 }} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>- Hao hụt</Text>
          </TouchableOpacity>
        ) : null}
        {nai ? (
          <TouchableOpacity onPress={() => onGhep(nai)} style={[kieuNut, { borderWidth: 1, borderColor: '#0b6e99', backgroundColor: '#ffffff' }]}>
            <Text style={{ color: '#0b6e99', fontWeight: 'bold', fontSize: 12 }} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>Cộng / Tách</Text>
          </TouchableOpacity>
        ) : null}
        {dangLuuCai ? (
          <View style={[kieuNut, { backgroundColor: '#d4edda' }]}>
            <Text style={{ color: '#155724', fontWeight: 'bold', fontSize: 12 }} numberOfLines={1}>Đang lưu</Text>
          </View>
        ) : (
          <TouchableOpacity onPress={onCaiSua} style={[kieuNut, { backgroundColor: '#e65100' }]}>
            <Text style={{ color: '#ffffff', fontWeight: 'bold', fontSize: 12 }} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>Cai Sữa Nhanh</Text>
          </TouchableOpacity>
        )}
      </View>
    </TouchableOpacity>
  );
};

// ===================== CỬA SỔ CHI TIẾT 1 NÁI =====================
// 4 ô số liệu + 2 tab nhỏ: Lịch sử (hao hụt / cộng thêm) · Việc chuồng đẻ
const ModalChiTietNaiDe = ({ item, du, onClose, onXemNai }) => {
  const [tab, setTab] = useState(HIEN_VIEC_CHUONG_DE ? 'VIEC' : 'LICH_SU'); // LICH_SU | VIEC
  const nai = du.naiTuThe(item.maTai);
  const so = nai ? du.soConCuaO(nai) : null;
  const haoDe = (Number(item.khoThai) || 0) + (Number(item.coiCoc) || 0) + (Number(item.chetNgop) || 0);
  const soDongLS = so ? so.dsHao.length + so.dsGhep.length : 0;
  const O = ({ nhan, gt, mau }) => (
    <View style={{ flex: 1, alignItems: 'center', paddingVertical: 8, backgroundColor: '#f8f9fa', borderRadius: 8 }}>
      <Text style={{ fontSize: 18, fontWeight: '900', color: mau || '#1b1f1d' }}>{gt}</Text>
      <Text style={{ fontSize: 11, color: '#6c757d', marginTop: 1 }} numberOfLines={1}>{nhan}</Text>
    </View>
  );
  const hoiXoa = (tieuDe, lam) => Alert.alert(tieuDe, 'Xóa dòng này? Số heo con của ổ sẽ được tính lại.', [
    { text: 'Không', style: 'cancel' }, { text: 'Xóa', style: 'destructive', onPress: lam },
  ]);
  // Gộp hao hụt + cộng thêm thành 1 danh sách, mới nhất ở trên
  const lichSu = so ? [
    ...so.dsHao.map((x) => ({ ...x, loai: 'HAO' })),
    ...so.dsGhep.map((x) => ({ ...x, loai: 'CONG' })),
  ].sort((x, y) => String(y.id).slice(2).localeCompare(String(x.id).slice(2))) : [];
  const NutTab = ({ ma, chu }) => (
    <TouchableOpacity onPress={() => setTab(ma)} style={{ flex: 1, paddingVertical: 9, alignItems: 'center', borderBottomWidth: 2.5, borderBottomColor: tab === ma ? '#1f6f4a' : '#e9ecef' }}>
      <Text style={{ fontSize: 13, fontWeight: '800', color: tab === ma ? '#1f6f4a' : '#868e96' }} numberOfLines={1}>{chu}</Text>
    </TouchableOpacity>
  );
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: 14 }}>
        <View style={{ backgroundColor: '#ffffff', borderRadius: 14, padding: 14, maxHeight: '90%' }}>
          {/* Bấm mã tai -> xem thẻ nái (lịch sử các lứa, nhật ký, đánh giá) */}
          <TouchableOpacity activeOpacity={0.6} onPress={() => onXemNai && onXemNai(item.maTai)} style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start' }}>
            <Text style={{ fontSize: 20, fontWeight: '900', color: '#c2410c' }}>{item.maTai}</Text>
            <View style={{ marginLeft: 8, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 12, backgroundColor: '#e8f4fa', borderWidth: 1, borderColor: '#b6dcee' }}>
              <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#0b6e99' }}>Xem thẻ nái ›</Text>
            </View>
          </TouchableOpacity>
          <Text style={{ fontSize: 12.5, color: '#5b625e', marginTop: 2 }}>
            {item.luaDe && item.luaDe !== '---' ? `${item.luaDe} · ` : ''}Đẻ {String(item.ngayDe || '---').substring(0, 10)}{nai ? ' · ' : ''}{nai ? <Text style={{ fontWeight: '900', color: '#1b1f1d' }}>{nai.tuoi === 0 ? 'Đẻ hôm nay' : `Đã đẻ ${nai.tuoi} ngày`}</Text> : null}
          </Text>
          <View style={{ flexDirection: 'row', gap: 6, marginTop: 12 }}>
            <O nhan="Sơ sinh" gt={item.soHeoCon || 0} />
            <O nhan="Hao lúc đẻ" gt={haoDe} mau={haoDe ? '#dc3545' : undefined} />
            <O nhan="Chọn nuôi" gt={item.chonNuoi || 0} />
            <O nhan="Còn lại" gt={so ? so.conLai : item.chonNuoi || 0} mau="#1f6f4a" />
          </View>
          {haoDe ? <Text style={{ fontSize: 11.5, color: '#6c757d', marginTop: 6 }}>Hao lúc đẻ: khô thai {Number(item.khoThai) || 0} · còi {Number(item.coiCoc) || 0} · ngộp {Number(item.chetNgop) || 0}</Text> : null}

          <View style={{ flexDirection: 'row', marginTop: 12 }}>
            <NutTab ma="LICH_SU" chu={`Lịch sử${soDongLS ? ` (${soDongLS})` : ''}`} />
            {HIEN_VIEC_CHUONG_DE && <NutTab ma="VIEC" chu="Việc chuồng đẻ" />}
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" style={{ flexShrink: 1, marginTop: 8 }}>
            {tab === 'LICH_SU' ? (
              lichSu.length === 0 ? (
                <Text style={{ fontSize: 12.5, color: '#8a929a', paddingVertical: 10 }}>Chưa có hao hụt hay cộng thêm.</Text>
              ) : lichSu.map((x) => (
                <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#f1f3ef', gap: 8 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 13.5, fontWeight: '800', color: x.loai === 'HAO' ? '#b42318' : '#0b6e99' }}>
                      {x.loai === 'HAO' ? `−${x.soCon} con · ${x.lyDo}` : chuGhep(x)}
                    </Text>
                    <Text style={{ fontSize: 11, color: '#5b625e' }}>{x.ngay}{x.nguoi ? ` · ${x.nguoi}` : ''}{x.ghiChu ? ` · ${x.ghiChu}` : ''}</Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => x.loai === 'HAO'
                      ? hoiXoa('Xóa hao hụt?', () => du.xoaHaoHut(nai, x.id))
                      : hoiXoa('Xóa dòng cộng thêm?', () => du.xoaGhep(nai, x.id))}
                    style={{ paddingHorizontal: 10, paddingVertical: 8 }}>
                    <Text style={{ color: '#b42318', fontWeight: '700', fontSize: 12 }}>Xóa</Text>
                  </TouchableOpacity>
                </View>
              ))
            ) : (
              <View>
                <Text style={{ fontSize: 11, color: '#868e96', marginBottom: 4 }}>Chạm để đánh dấu · nhấn giữ để chọn ngày đã làm</Text>
                {nai ? <DanhSachViecO du={du} nai={nai} /> : <Text style={{ fontSize: 12, color: '#8a929a' }}>Không tìm thấy dòng Đẻ của nái này.</Text>}
              </View>
            )}
          </ScrollView>

          <TouchableOpacity onPress={onClose} style={{ marginTop: 10, paddingVertical: 12, borderRadius: 8, backgroundColor: '#f1f3f5', alignItems: 'center' }}>
            <Text style={{ fontSize: 13, fontWeight: '800', color: '#495057' }}>Đóng</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

export default FarrowingTab;