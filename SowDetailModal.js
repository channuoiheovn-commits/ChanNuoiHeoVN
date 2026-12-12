import React from 'react';
import {
  Modal,
  View,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { Text } from './ChuCoDinh';
import { HangAnh } from './AnhChup'; // 📷
import { duocSuaXoa } from './nguoiNhap'; // 🔐 quyền sửa / xóa dòng nhật ký // 🔠 Text / TextInput có chỉnh cỡ chữ theo Cài đặt
import { layCacLuaDeCuaNai } from './SoHeoThit';
import { collection, query, where, documentId, getDocs } from 'firebase/firestore';
import { db } from './FirebaseConfig';
import { TEN_COLLECTION_VIEC_CHUONG_DE, maDoc } from './ViecChuongDe'; // 🐖 hao hụt / cộng tách theo từng lứa
import DanhGiaNai from './DanhGiaNai'; // ⭐ tab đánh giá nái // 📜 lịch sử lứa đẻ lấy từ nhật ký nhập liệu

const SowDetailModal = ({ 
  visible, 
  onClose, 
  styles,
  parseToDateObject,
  selectedHeoDetail,
  nhomNaiTab2,
  danhSachLichSu,
  danhSachDangDe,
  onSuaSuKien, // ✏️ sửa 1 dòng nhật ký (App đóng thẻ nái rồi mở cửa sổ sửa)
  onXoaSuKien, // 🗑 xóa 1 dòng nhật ký (App hỏi lại rồi xóa)
}) => {

  const [khayMenuPhu, setKhayMenuPhu] = React.useState('HO_SO');

  const epNgayChuanVietNam = (str) => {
    if (!str || str.toString().trim() === "" || str.toString().trim() === "---") return "---";
    let s = str.toString().trim();
    
    // 🎯 SỬA CHI MẠNG: Tách vách gạch ngang của Google Sheets để ép về chuẩn định dạng ngày Việt Nam
    if (s.includes('-') && s.substring(0, 10).split('-').length === 3) {
      const p = s.substring(0, 10).split('-');
      if (p[0].length === 4) return `${p[2]}/${p[1]}/${p[0]}`; // YYYY-MM-DD -> DD/MM/YYYY
    }
    if (s.includes('/') && s.split('/').length === 3) return s.substring(0, 10);
    
    const d = new Date(s);
    if (isNaN(d.getTime())) return s.substring(0, 10);
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
  };

  const maTaiModal = selectedHeoDetail?.maTai?.toString().toUpperCase().trim() || "";

  // 🐖 Hao hụt theo mẹ + cộng / tách của TỪNG LỨA (đọc 1 lần khi mở chi tiết nái, theo mã các lần đẻ)
  const [haoTheoLua, setHaoTheoLua] = React.useState({}); // id document -> data
  const [moHaoLua, setMoHaoLua] = React.useState(null);   // lứa đang bung danh sách chi tiết
  const chuoiIdDe = React.useMemo(() => (visible && maTaiModal
    ? layCacLuaDeCuaNai(danhSachLichSu, maTaiModal, selectedHeoDetail?.luaGoc || selectedHeoDetail?.nhom).map((l) => l.id).filter(Boolean).join('|')
    : ''), [visible, maTaiModal, danhSachLichSu]);
  React.useEffect(() => {
    if (!chuoiIdDe) { setHaoTheoLua({}); return undefined; }
    let conSong = true;
    const ma = chuoiIdDe.split('|').map(maDoc);
    (async () => {
      const kq = {};
      try {
        for (let i = 0; i < ma.length; i += 30) {
          const snap = await getDocs(query(collection(db, TEN_COLLECTION_VIEC_CHUONG_DE), where(documentId(), 'in', ma.slice(i, i + 30))));
          snap.docs.forEach((d) => { kq[d.id] = d.data(); });
        }
      } catch (e) { console.log('Đọc hao hụt theo lứa lỗi:', e && e.code); }
      if (conSong) setHaoTheoLua(kq);
    })();
    return () => { conSong = false; };
  }, [chuoiIdDe]);
  const tomTatHaoLua = (idDe) => {
    const d = haoTheoLua[maDoc(idDe)];
    if (!d) return null;
    const dsHao = Object.values(d.haoHut || {}).filter(Boolean);
    const dsGhep = Object.values(d.ghepBay || {}).filter(Boolean);
    if (!dsHao.length && !dsGhep.length) return null;
    const hao = dsHao.reduce((t, x) => t + (Number(x.soCon) || 0), 0);
    const ghep = dsGhep.reduce((t, x) => t + (Number(x.soCon) || 0), 0);
    const theoLyDo = {};
    dsHao.forEach((x) => { theoLyDo[x.lyDo || 'Khác'] = (theoLyDo[x.lyDo || 'Khác'] || 0) + (Number(x.soCon) || 0); });
    const chiTiet = [
      ...dsHao.map((x) => ({ ngay: x.ngay, chu: `−${x.soCon} con · ${x.lyDo || 'Khác'}`, ghiChu: x.ghiChu, mau: '#c82333', anh: x.anh })),
      ...dsGhep.map((x) => ({ ngay: x.ngay, chu: x.voiMaTai ? (x.soCon > 0 ? `+${x.soCon} con ← ${x.voiMaTai}` : `${x.soCon} con → ${x.voiMaTai}`) : (x.soCon > 0 ? `+${x.soCon} con · cộng thêm` : `${x.soCon} con · tách bớt`), ghiChu: x.ghiChu, mau: '#0b6e99' })),
    ].sort((a, b) => String(a.ngay || '').split('/').reverse().join('').localeCompare(String(b.ngay || '').split('/').reverse().join('')));
    return { hao, ghep, theoLyDo, chiTiet };
  };

  // 🎯 BẢN VÁ TRUY VẾT TỐI CAO: Bốc trọn vẹn thông tin lứa và trạng thái sống mới nhất ngoài RAM đàn nái
  const duLieuNaiMoiNhatRealTime = (() => {
    const mangGocSong = global.danhSachCapNhatTrangThai || [];
    if (Array.isArray(mangGocSong) && maTaiModal !== "") {
      const timThayNaiReal = mangGocSong.find(h => h && h.maTai && h.maTai.toString().toUpperCase().trim() === maTaiModal);
      if (timThayNaiReal) return timThayNaiReal;
    }
    return selectedHeoDetail;
  })();

  const trangThaiXacThucNai = (duLieuNaiMoiNhatRealTime?.trangThaiDienThoai || duLieuNaiMoiNhatRealTime?.trangThaiCotH || duLieuNaiMoiNhatRealTime?.trangThai || "CHOR_PHOI").toString().trim().toUpperCase().normalize("NFC");
  const laNaiMangBau = trangThaiXacThucNai === "PHỐI";
const laNaiNuoiCon = trangThaiXacThucNai === "ĐẺ";
const laNaiDaThai = trangThaiXacThucNai === "THẢI";
const laNaiTheoDoi = !laNaiMangBau && !laNaiNuoiCon && !laNaiDaThai;

// 🔎 NẾU ĐANG "THEO DÕI": lục lịch sử của con nái này để tìm sự kiện gần nhất có ý nghĩa (Sảy Thai, Lốc, Cai Sữa...)
const suKienGanNhatKhiTheoDoi = (() => {
  if (!laNaiTheoDoi) return null;
  const mangLichSu = Array.isArray(danhSachLichSu) ? danhSachLichSu : [];
  const lichSuCuaNai = mangLichSu.filter(l => 
    l && l.maTai && l.maTai.toString().toUpperCase().trim() === maTaiModal &&
    l.suKien && l.suKien.toString().trim().toUpperCase() !== "THEO DÕI" && l.suKien.toString().trim().normalize('NFC') !== "Hình Ảnh"
  );
  if (lichSuCuaNai.length === 0) return null;
  // Dòng mới nhất lên đầu, giống cách các danh sách khác trong app đang sắp xếp
  lichSuCuaNai.sort((a, b) => (b.id || "").toString().localeCompare((a.id || "").toString()));
  return lichSuCuaNai[0];
})();


  return (
    <Modal visible={visible} transparent={true} animationType="fade" onRequestClose={() => { setKhayMenuPhu('HO_SO'); onClose(); }}>
      <View style={styles.modalOverlay}>
<View style={[styles.popupCard, { width: '96%', maxHeight: '86%', paddingHorizontal: 8 }]}>
          <Text style={[styles.popupTitle, { fontSize: 16, color: '#007bff', marginBottom: 5, fontWeight: 'bold', textAlign: 'center' }]}>
            CHI TIẾT HEO NÁI: {duLieuNaiMoiNhatRealTime?.maTai}
          </Text>
          
          <View style={{ flexDirection: 'row', backgroundColor: '#f1f3f5', padding: 3, borderRadius: 10, marginBottom: 12 }}>
            <TouchableOpacity activeOpacity={0.7} onPress={() => setKhayMenuPhu('HO_SO')} style={{ flex: 1, backgroundColor: khayMenuPhu === 'HO_SO' ? '#ffffff' : 'transparent', paddingVertical: 8, borderRadius: 8, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: khayMenuPhu === 'HO_SO' ? '#e65100' : '#5c6770' }}>📋 Thẻ Nái</Text>
            </TouchableOpacity>
            <TouchableOpacity activeOpacity={0.7} onPress={() => setKhayMenuPhu('SUNG_KIEN')} style={{ flex: 1, backgroundColor: khayMenuPhu === 'SUNG_KIEN' ? '#ffffff' : 'transparent', paddingVertical: 8, borderRadius: 8, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: khayMenuPhu === 'SUNG_KIEN' ? '#e65100' : '#5c6770' }}>📝 Nhật Ký</Text>
            </TouchableOpacity>
            <TouchableOpacity activeOpacity={0.7} onPress={() => setKhayMenuPhu('DANH_GIA')} style={{ flex: 1, backgroundColor: khayMenuPhu === 'DANH_GIA' ? '#ffffff' : 'transparent', paddingVertical: 8, borderRadius: 8, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: khayMenuPhu === 'DANH_GIA' ? '#e65100' : '#5c6770' }}>⭐ Đánh Giá</Text>
            </TouchableOpacity>
          </View>
          
          <ScrollView showsVerticalScrollIndicator={false} style={{ marginTop: 5 }} nestedScrollEnabled={true}>
            {khayMenuPhu === 'HO_SO' && (
              <View>
                {/* KHỐI 1: THÔNG TIN CHUNG CỦA NÁI ĐÃ ĐƯỢC ÉP BỐC ĐÚNG DATA ĐỒNG BỘ REALTIME */}
                <View style={{ backgroundColor: '#f8f9fa', borderRadius: 8, padding: 12, marginBottom: 12, borderWidth: 1, borderColor: '#e9ecef' }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 0.5, borderBottomColor: '#dee2e6' }}>
                    <Text style={{ fontSize: 13, color: '#6c757d', fontWeight: '500' }}>Giống Heo Nái</Text>
                    <Text style={{ fontSize: 13, color: '#111111', fontWeight: 'bold' }}>{duLieuNaiMoiNhatRealTime?.giong || "---"}</Text>
                  </View>
                  
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 0.5, borderBottomColor: '#dee2e6' }}>
                    <Text style={{ fontSize: 13, color: '#6c757d', fontWeight: '500' }}>Lứa hiện tại</Text>
                    <Text style={{ fontSize: 13, color: '#e83e8c', fontWeight: 'bold' }}>{duLieuNaiMoiNhatRealTime?.lua || duLieuNaiMoiNhatRealTime?.luaHienThiThongMinh || "Hậu bị"}</Text>
                  </View>
                  
                 <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 }}>
  <Text style={{ fontSize: 13, color: '#6c757d', fontWeight: '500' }}>Trạng Thái Hiện Tại</Text>
  <View style={{ alignItems: 'flex-end' }}>
    <Text style={{ 
      fontSize: 13, 
      fontWeight: 'bold',
      color: laNaiMangBau ? '#007bff' : (laNaiNuoiCon ? '#28a745' : (laNaiDaThai ? '#dc3545' : '#e65100'))
    }}>
      {laNaiMangBau ? "Đang Bầu" : (laNaiNuoiCon ? "Đang Đẻ" : (laNaiDaThai ? "Đã Thải Loại ❌" : "Theo Dõi 📋"))}
    </Text>
    {suKienGanNhatKhiTheoDoi && (
      <Text style={{ fontSize: 10.5, color: '#8a6d3b', marginTop: 2, fontStyle: 'italic' }}>
        Gần nhất: {suKienGanNhatKhiTheoDoi.suKien} ({suKienGanNhatKhiTheoDoi.ngay || suKienGanNhatKhiTheoDoi.thoiGianNhap || "?"})
      </Text>
    )}
  </View>
</View>
                </View>

                {/* KHỐI 2: CHI TIẾT THEO DÕI ĐỘNG CHO NHÓM MANG THAI */}
                {laNaiMangBau && (
                  <View style={{ backgroundColor: '#fffaf5', borderRadius: 8, padding: 12, marginBottom: 5, borderWidth: 1, borderColor: '#ffd3b6' }}>
                    {(() => {
                      const lichSuModal = Array.isArray(danhSachLichSu) ? danhSachLichSu.filter(sk => sk && sk.maTai && sk.maTai.toString().toUpperCase().trim() === maTaiModal && sk.actionType !== "delete") : [];
                      lichSuModal.sort((a, b) => (parseToDateObject(b.ngay)?.getTime() || 0) - (parseToDateObject(a.ngay)?.getTime() || 0));
                      let ngayPhoiThucTeOutside = "---";
                      if (lichSuModal.length > 0 && lichSuModal[0] && lichSuModal[0].suKien === "Phối") { ngayPhoiThucTeOutside = lichSuModal[0].ngay || "---"; } 
                      else { ngayPhoiThucTeOutside = duLieuNaiMoiNhatRealTime?.ngayPhoiDong || duLieuNaiMoiNhatRealTime?.ngayCotI || "---"; }
                      global.tinhToanModalBauTmp = { ngayPhoi: ngayPhoiThucTeOutside, ngayDuKien: duLieuNaiMoiNhatRealTime?.ngayDuKienDeMoi || "---" };
                      return null;
                    })()}
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 0.5, borderBottomColor: '#ffe5d4' }}>
                      <Text style={{ fontSize: 13, color: '#555555' }}>Ngày Phối Giống</Text>
                      <Text style={{ fontSize: 13, color: '#111111', fontWeight: '600' }}>{epNgayChuanVietNam(global.tinhToanModalBauTmp?.ngayPhoi)}</Text>
                    </View>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 0.5, borderBottomColor: '#ffe5d4' }}>
                      <Text style={{ fontSize: 13, color: '#555555' }}>Ngày Dự Kiến Đẻ</Text>
                      <Text style={{ fontSize: 13, color: '#28a745', fontWeight: 'bold' }}>{epNgayChuanVietNam(global.tinhToanModalBauTmp?.ngayDuKien)}</Text>
                    </View>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 0.5, borderBottomColor: '#ffe5d4' }}>
                      <Text style={{ fontSize: 13, color: '#555555' }}>Thời Gian Bầu (Ngày)</Text>
                      <Text style={{ fontSize: 13, color: '#007bff', fontWeight: 'bold' }}>
                        {(() => {
                          const ngayPhoiGoc = parseToDateObject(global.tinhToanModalBauTmp?.ngayPhoi); if (!ngayPhoiGoc) return "---";
                          const dNay = new Date(); dNay.setHours(0, 0, 0, 0);
                          const soNgayBauModal = Math.round((dNay.getTime() - ngayPhoiGoc.getTime()) / 86400000);
                          return soNgayBauModal <= 0 ? "Mới Phối ✨" : `${soNgayBauModal} ngày`;
                        })()}
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', paddingVertical: 6 }}>
                      <Text style={{ fontSize: 13, color: '#555555' }}>Thời Gian Bầu (Tuần)</Text>
                      <Text style={{ fontSize: 13, color: '#007bff', fontWeight: 'bold' }}>
                        {(() => {
                          const ngayPhoiGoc = parseToDateObject(global.tinhToanModalBauTmp?.ngayPhoi); if (!ngayPhoiGoc) return "---";
                          const dNay = new Date(); dNay.setHours(0, 0, 0, 0);
                          const soNgayBauModal = Math.round((dNay.getTime() - ngayPhoiGoc.getTime()) / 86400000);
                          const soTuanBauModal = Math.floor(soNgayBauModal / 7);
                          return soNgayBauModal <= 0 || soTuanBauModal === 0 ? "Mới Phối ✨" : `${soTuanBauModal} tuần`;
                        })()}
                      </Text>
                    </View>
                  </View>
                )}
                {/* KHỐI 3: CHÚ Ý CHO NHÓM CHƯA PHỐI THEO DÕI */}
                {laNaiTheoDoi && (
                  <View style={{ paddingVertical: 12, backgroundColor: '#fff3cd', borderRadius: 8, paddingHorizontal: 12, borderWidth: 1, borderColor: '#ffeeba', marginBottom: 12 }}>
                    <Text style={{ fontSize: 13, color: '#856404', fontWeight: 'bold', textAlign: 'center', lineHeight: 18 }}>Chú ý: Heo nái đang theo dõi chu kỳ cách ly. Hãy chú ý thời mốc lên giống tiếp theo để phối kịp thời!</Text>
                  </View>
                )}

                {/* KHỐI 4: CHI TIẾT SẢN XUẤT CHO NHÓM NUÔI CON */}
                {laNaiNuoiCon && (
                  <View style={{ backgroundColor: '#f4fbf7', borderRadius: 8, padding: 12, marginBottom: 12, borderWidth: 1, borderColor: '#c3e6cb' }}>
                    {(() => {
                      const mangLichSuDe = Array.isArray(danhSachLichSu) ? danhSachLichSu.filter(i => i && i.maTai && i.maTai.toString().toUpperCase().trim() === maTaiModal && i.suKien === "Đẻ" && i.actionType !== "delete") : [];
                      mangLichSuDe.sort((a, b) => (parseToDateObject(b.ngay)?.getTime() || 0) - (parseToDateObject(a.ngay)?.getTime() || 0));
                      const skDeGanNhat = mangLichSuDe.length > 0 ? mangLichSuDe[0] : null;
                      global.soLieuNuoiConRamTmp = {
                        ngayDe: duLieuNaiMoiNhatRealTime?.ngayDeDongThoiGianThuc || (skDeGanNhat ? skDeGanNhat.ngay : "---"),
                        soHeoCon: skDeGanNhat ? String(skDeGanNhat.soHeo) : "0",
                        khoThai: skDeGanNhat ? String(skDeGanNhat.khoThai) : "0",
                        coiCoc: skDeGanNhat ? String(skDeGanNhat.coiCoc) : "0",
                        chetNgop: skDeGanNhat ? String(skDeGanNhat.chetNgop) : "0",
                        chonNuoi: skDeGanNhat ? String(skDeGanNhat.chonNuoi) : "0"
                      };
                      return null;
                    })()}
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 0.5, borderBottomColor: '#d4edda' }}>
                      <Text style={{ fontSize: 13, color: '#555555' }}>Ngày Đẻ Thực Tế</Text>
                      <Text style={{ fontSize: 13, color: '#111111', fontWeight: '600' }}>{epNgayChuanVietNam(global.soLieuNuoiConRamTmp?.ngayDe)}</Text>
                    </View>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 0.5, borderBottomColor: '#d4edda' }}>
                      <Text style={{ fontSize: 13, color: '#555555' }}>Tổng Số Heo Sơ Sinh</Text>
                      <Text style={{ fontSize: 13, color: '#28a745', fontWeight: 'bold' }}>{global.soLieuNuoiConRamTmp?.soHeoCon} con</Text>
                    </View>
                    <View style={{ backgroundColor: '#ffffff', borderRadius: 6, paddingHorizontal: 10, paddingVertical: 8, marginTop: 4, marginBottom: 4, borderWidth: 0.5, borderColor: '#dee2e6' }}>
                      <Text style={{ fontSize: 12, color: '#666666', lineHeight: 18 }}>Khô thai: {global.soLieuNuoiConRamTmp?.khoThai} | Còi: {global.soLieuNuoiConRamTmp?.coiCoc} | Ngộp: {global.soLieuNuoiConRamTmp?.chetNgop}</Text>
                      <Text style={{ fontSize: 12, color: '#111111', fontWeight: 'bold', marginTop: 5 }}>Chọn Nuôi Thực Tế: <Text style={{ color: '#28a745' }}>{global.soLieuNuoiConRamTmp?.chonNuoi} con</Text></Text>
                    </View>
                  </View>
                )}

                {laNaiDaThai && (
                  <View style={{ backgroundColor: '#f8f9fa', borderRadius: 8, padding: 12, marginBottom: 12, borderWidth: 1, borderColor: '#dee2e6' }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 0.5, borderBottomColor: '#dee2e6' }}>
                      <Text style={{ fontSize: 13, color: '#555555' }}>Ngày Đẻ Thực Tế</Text>
                      <Text style={{ fontSize: 13, color: '#6c757d', fontWeight: 'bold' }}>{epNgayChuanVietNam(global.soLieuNuoiConRamTmp?.ngayDe || duLieuNaiMoiNhatRealTime?.ngayDeCotJ)}</Text>
                    </View>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 0.5, borderBottomColor: '#dee2e6' }}>
                      <Text style={{ fontSize: 13, color: '#555555' }}>Ngày Cai Sữa</Text>
                      <Text style={{ color: '#6c757d', fontSize: 13, fontWeight: 'bold' }}>{epNgayChuanVietNam(duLieuNaiMoiNhatRealTime?.ngayCaiSuaCotKhat)}</Text>
                    </View>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 }}>
                      <Text style={{ fontSize: 13, color: '#555555' }}>Tháng Đẻ Ghi Nhận</Text>
                      <Text style={{ fontSize: 13, color: '#111111', fontWeight: '600' }}>{duLieuNaiMoiNhatRealTime?.thangDeCotK || "---"}</Text>
                    </View>
                  </View>
                )}

                <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#495057', marginTop: 10, marginBottom: 8 }}>📜 LỊCH SỬ CÁC LỨA ĐÃ ĐẺ THÀNH CÔNG</Text>
                {(() => {
                  const lichSuDeGopOffline = layCacLuaDeCuaNai(danhSachLichSu, maTaiModal, selectedHeoDetail?.luaGoc || selectedHeoDetail?.nhom);
                  if (lichSuDeGopOffline.length === 0) { return <View style={{ padding: 12, backgroundColor: '#fcfcfc', borderRadius: 8, borderWidth: 1, borderColor: '#eaeaea' }}><Text style={{ fontSize: 12, color: '#95a5a6', textAlign: 'center', fontStyle: 'italic' }}>Chưa ghi nhận dữ liệu lịch sử lứa đẻ nào cho mã tai này.</Text></View>; }
                  return lichSuDeGopOffline.map((item, index) => (
                    <View key={`hist_farr_${index}`} style={{ backgroundColor: '#ffffff', borderRadius: 8, marginBottom: 10, borderWidth: 1, borderColor: '#eef2f5', flexDirection: 'row', overflow: 'hidden' }}>
                      <View style={{ width: 4, backgroundColor: '#ced4da' }} />
                      <View style={{ flex: 1, padding: 12 }}>
                       <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
  <Text style={{ fontSize: 12, fontWeight: '700', color: '#495057' }}>Lứa đẻ: {item.luaDe || "---"}</Text>
  <Text style={{ fontSize: 11, color: '#6c757d' }}>Ngày đẻ: {epNgayChuanVietNam(item.ngayDe)}</Text>
</View>
                     <View style={{ backgroundColor: '#f8f9fa', borderRadius: 6, padding: 8, borderWidth: 0.5, borderColor: '#eee' }}>
  <Text style={{ fontSize: 11, color: '#666666', lineHeight: 18 }}>Sơ sinh sống: <Text style={{ fontWeight: '700', color: '#28a745' }}>{item.soHeoCon || "0"}</Text> con | Khô: {item.khoThai || 0} | Còi: {item.coiCoc || 0} | Ngộp: {item.chetNgop || 0}</Text>
  <Text style={{ fontSize: 11, color: '#111111', fontWeight: 'bold', marginTop: 4 }}>Chọn Nuôi: <Text style={{ color: '#28a745' }}>{item.chonNuoi || 0} con</Text></Text>
  
  {/* 🌟 PHÂN KHU KHÔI PHỤC: Hiện rõ ràng Ngày Cai Sữa và Số Ngày Nuôi Con của từng lứa đẻ cũ */}
  {item.ngayCaiSua && item.ngayCaiSua !== "" && item.ngayCaiSua !== "---" && (
    <View style={{ borderTopWidth: 0.5, borderTopColor: '#dee2e6', marginTop: 6, paddingTop: 6 }}>
      <Text style={{ fontSize: 11, color: '#2c3e50', fontWeight: '500' }}>Số Con Cai Sữa Đạt: <Text style={{ fontWeight: '700', color: '#007bff' }}>{item.soConCaiSua || "0"} con</Text></Text>
      <Text style={{ fontSize: 11, color: '#6c757d', marginTop: 2 }}>Ngày cai sữa: <Text style={{ color: '#111111', fontWeight: '500' }}>{epNgayChuanVietNam(item.ngayCaiSua)}</Text></Text>
      {item.soNgay && item.soNgay !== "0" && <Text style={{ fontSize: 11, color: '#007bff', fontWeight: '600', marginTop: 2 }}>Nuôi con: {item.soNgay} ngày</Text>}
      {item.ghiChuCaiSua ? <Text style={{ fontSize: 11, color: '#6c757d', fontStyle: 'italic', marginTop: 4 }}>Ghi chú cai sữa: {item.ghiChuCaiSua}</Text> : null}
    </View>
  )}

  {/* 🐖 Hao hụt theo mẹ + cộng / tách của lứa này (nhập ở tab Đang Đẻ) */}
  {(() => {
    const t = tomTatHaoLua(item.id);
    if (!t) return null;
    const mo = moHaoLua === item.id;
    const lyDo = Object.entries(t.theoLyDo).map(([k, v]) => `${k} ${v}`).join(', ');
    return (
      <TouchableOpacity activeOpacity={0.7} onPress={() => setMoHaoLua(mo ? null : item.id)}
        style={{ borderTopWidth: 0.5, borderTopColor: '#dee2e6', marginTop: 6, paddingTop: 6 }}>
        {t.hao ? <Text style={{ fontSize: 11, color: '#c82333', fontWeight: '700' }}>Hao theo mẹ: {t.hao} con{lyDo ? ` (${lyDo})` : ''}</Text> : null}
        {t.ghep ? <Text style={{ fontSize: 11, color: '#0b6e99', fontWeight: '700', marginTop: t.hao ? 2 : 0 }}>{t.ghep > 0 ? `Cộng thêm: +${t.ghep} con` : `Tách bớt: ${t.ghep} con`}</Text> : null}
        <Text style={{ fontSize: 10.5, color: '#8a929a', marginTop: 2 }}>{mo ? 'Thu gọn ▴' : `Xem chi tiết ${t.chiTiet.length} lần ghi ▾`}</Text>
        {mo && t.chiTiet.map((x, i) => (
          <View key={i}>
            <Text style={{ fontSize: 11, color: x.mau, marginTop: 3 }}>
              {String(x.ngay || '').slice(0, 5)} · {x.chu}{x.ghiChu ? <Text style={{ color: '#6c757d' }}>{` · ${x.ghiChu}`}</Text> : null}
            </Text>
            <HangAnh anh={x.anh} co={34} />
          </View>
        ))}
      </TouchableOpacity>
    );
  })()}
</View>

                      </View>
                    </View>
                  ));
                })()}
              </View>
            )}
            {/* ─── VÁCH 2: NHẬT KÝ SỰ KIỆN GÔM HOÀN TOÀN TỪ TAB 1 ─── */}
            {khayMenuPhu === 'SUNG_KIEN' && (
              <View style={{ paddingBottom: 10 }}>
                {(() => {
                 const mangSuKienNaiLocDuoc = Array.isArray(danhSachLichSu) ? danhSachLichSu.filter(i => i && i.maTai && i.maTai.toString().toUpperCase().trim() === maTaiModal && i.actionType !== "delete") : [];
                  
                  mangSuKienNaiLocDuoc.sort((a, b) => (parseToDateObject(a.ngay)?.getTime() || 0) - (parseToDateObject(b.ngay)?.getTime() || 0));

                  if (mangSuKienNaiLocDuoc.length === 0) {
                    return (
                      <View style={{ padding: 25, backgroundColor: '#fdfdfd', borderRadius: 10, borderWidth: 1, borderColor: '#eef2f5', alignItems: 'center', justifyContent: 'center', marginTop: 5 }}>
                        <Text style={{ fontSize: 13, color: '#95a5a6', fontStyle: 'italic', textAlign: 'center' }}>Nái chưa phát sinh sự kiện gieo tinh, sơ sinh hay vắc-xin nào ở Tab 1.</Text>
                      </View>
                    );
                  }

                 return mangSuKienNaiLocDuoc.map((skRow, sIdx) => {
                    const tenSk = (skRow.suKien || "---").toString().trim();
                    const laPhoi = tenSk.includes("Phối") || tenSk.includes("PHOI");
                    const laDe = tenSk.includes("Đẻ") || tenSk.includes("DE");
                    const laCaiSua = tenSk.includes("Cai Sữa") || tenSk.includes("CAI");

                    return (
                      <View 
                        key={`popup_log_row_${sIdx}`}
                        style={{ 
                          backgroundColor: '#ffffff', 
                          borderWidth: 0.8, 
                          borderColor: '#e9ecef', 
                          borderRadius: 10, 
                          padding: 10, 
                          marginBottom: 8,
                          flexDirection: 'row',
                          alignItems: 'center'
                        }}
                      >
                     {/* 📅 CỘT TRÁI: ĐƠN GIẢN HÓA - CHỈ HIỂN THỊ DUY NHẤT 1 DÒNG NGÀY THÁNG CĂNG PHẲNG */}
<View style={{ width: '36%', borderRightWidth: 1.2, borderRightColor: '#f1f3f5', paddingRight: 4, justifyContent: 'center' }}>
                          <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#1a1f23', textAlign: 'left' }} numberOfLines={1}>
                            {epNgayChuanVietNam(skRow.ngay)}
                          </Text>
                        </View>


                        {/* 🛠️ CỘT PHẢI: Tên sự kiện nghiệp vụ và chi tiết thông số sản xuất */}
                        <View style={{ flex: 1, paddingLeft: 10 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                            <View style={{ backgroundColor: laPhoi ? '#e7f1ff' : (laDe ? '#eafaf1' : '#f8f9fa'), paddingHorizontal: 7, paddingVertical: 2, borderRadius: 5 }}>
                              <Text style={{ fontSize: 11, fontWeight: '900', color: laPhoi ? '#007bff' : (laDe ? '#28a745' : '#495057'), letterSpacing: 0.2 }}>
                                {tenSk.toUpperCase()}
                              </Text>
                            </View>
                            {skRow.syncStatus === "waiting" && (
                              <Text style={{ fontSize: 9.5, color: '#e65100', fontStyle: 'italic', fontWeight: '600' }}>Ghi tạm...</Text>
                            )}
                          </View>
                          
                          {laDe && (skRow.soHeo || skRow.chonNuoi) ? (
                            <Text style={{ fontSize: 11.5, color: '#333333', fontWeight: '500', marginBottom: 2 }}>
                              Sơ sinh: <Text style={{ color: '#28a745', fontWeight: 'bold' }}>{skRow.soHeo || "0"}</Text> con | Nuôi: <Text style={{ color: '#28a745', fontWeight: 'bold' }}>{skRow.chonNuoi || "0"}</Text> con
                            </Text>
                          ) : null}

                          {laCaiSua && skRow.soHeo ? (
                            <Text style={{ fontSize: 11.5, color: '#333333', fontWeight: '500', marginBottom: 2 }}>
                              Cai sữa đạt: <Text style={{ color: '#fd7e14', fontWeight: 'bold' }}>{skRow.soHeo}</Text> con
                            </Text>
                          ) : null}

                          {skRow.ghiChu ? (
                            <Text style={{ fontSize: 11, color: '#7f8c8d', fontStyle: 'italic' }} numberOfLines={1}>
                              📝 {skRow.ghiChu}
                            </Text>
                          ) : null}
                          <HangAnh anh={skRow.anh} co={38} />
                          {/* ✏️🗑 Sửa / Xóa dòng nhật ký ngay trong thẻ nái (theo quyền: chủ trại mọi dòng, thành viên dòng của mình) */}
                          {skRow.syncStatus !== "waiting" && duocSuaXoa(skRow) && (typeof onSuaSuKien === 'function' || typeof onXoaSuKien === 'function') ? (
                            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 6 }}>
                              {typeof onSuaSuKien === 'function' && (
                                <TouchableOpacity activeOpacity={0.6} onPress={() => onSuaSuKien(skRow)} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                                  style={{ paddingHorizontal: 12, paddingVertical: 4, borderRadius: 6, borderWidth: 1, borderColor: '#ffc107', backgroundColor: '#ffffff' }}>
                                  <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#b58100' }}>Sửa</Text>
                                </TouchableOpacity>
                              )}
                              {typeof onXoaSuKien === 'function' && (
                                <TouchableOpacity activeOpacity={0.6} onPress={() => onXoaSuKien(skRow)} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                                  style={{ paddingHorizontal: 12, paddingVertical: 4, borderRadius: 6, borderWidth: 1, borderColor: '#dc3545', backgroundColor: '#ffffff' }}>
                                  <Text style={{ fontSize: 11, fontWeight: 'bold', color: '#dc3545' }}>Xóa</Text>
                                </TouchableOpacity>
                              )}
                            </View>
                          ) : null}
                        </View>

                      </View>
                    );
                  });
                })()}
              </View>
            )}
            {khayMenuPhu === 'DANH_GIA' && (
              <DanhGiaNai danhSachLichSu={danhSachLichSu} maTai={maTaiModal} luaGoc={selectedHeoDetail?.luaGoc || selectedHeoDetail?.nhom} parseToDateObject={parseToDateObject} />
            )}
          </ScrollView>

          <View style={{ marginTop: 15, borderTopWidth: 1, borderTopColor: '#f1f2f6', paddingTop: 12 }}>
            <TouchableOpacity onPress={() => { setKhayMenuPhu('HO_SO'); onClose(); }} activeOpacity={0.7} style={{ backgroundColor: '#6c757d', paddingVertical: 12, borderRadius: 8, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: '#ffffff', fontWeight: 'bold', fontSize: 14 }}>ĐÓNG CỬA SỔ XEM</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

export default SowDetailModal;