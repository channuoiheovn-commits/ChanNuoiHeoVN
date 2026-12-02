import React, { useState } from 'react';

// 🆕 Khối "Mã tai vừa thêm hôm nay": mặc định thu gọn 1 dòng, bấm vào mới xem chi tiết
const KhoiMaTaiHomNay = ({ so, cacMa, children }) => {
  const [mo, setMo] = useState(false);
  const xemTruoc = cacMa.slice(0, 4).join(', ') + (cacMa.length > 4 ? '…' : '');
  return (
    <View style={{ paddingHorizontal: 15, marginTop: 5, marginBottom: 5 }}>
      <TouchableOpacity activeOpacity={0.7} onPress={() => setMo(!mo)}
        style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 10, borderRadius: 10, backgroundColor: '#fffdf6', borderWidth: 1, borderColor: '#fbc48c' }}>
        <Text style={{ fontSize: 12.5, color: '#e65100', fontWeight: 'bold' }}>🆕 Mã tai vừa thêm hôm nay ({so})</Text>
        {!mo ? <Text style={{ flex: 1, fontSize: 12, color: '#007bff', fontWeight: '700', marginLeft: 6 }} numberOfLines={1}>{xemTruoc}</Text> : <View style={{ flex: 1 }} />}
        <Text style={{ fontSize: 12, color: '#e65100', fontWeight: '800', marginLeft: 6 }}>{mo ? 'Ẩn ▲' : 'Xem ▼'}</Text>
      </TouchableOpacity>
      {mo ? children : null}
    </View>
  );
};
import { View, Text, TextInput, FlatList, TouchableOpacity, ScrollView, Alert, Keyboard } from 'react-native';
import ThemNhieuMaTai from './ThemNhieuMaTai'; // ➕ tạo nhiều mã tai chạy theo số
import { tinhDanhGiaNai } from './DanhGiaNai'; // ⭐ điểm A/B/C/D cạnh số lứa
import { NhanNguoiNhap, NhanChiXem, duocThem, duocSuaXoa, chanNeuKhongDuQuyen } from './nguoiNhap'; // 🔐 quyền + ✍️ người nhập

// 🆕 Mã tai được TẠO HÔM NAY: chỉ dựa vào thời gian tạo, không cần cờ "vừa nhập" nào khác.
// Thứ tự dò: thoiGianNhap ("dd/mm/yyyy hh:mm:ss") -> taoLuc (giờ máy chủ) -> mã id "MTSK_<thời điểm tạo>"
const msTaoMaTai = (heo) => {
  if (!heo) return 0;
  const tg = heo.thoiGianNhap;
  if (typeof tg === 'string') {
    const m = tg.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
    if (m) return new Date(+m[3], +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)).getTime();
  }
  const tl = heo.taoLuc;
  if (tl && typeof tl.toDate === 'function') return tl.toDate().getTime();
  if (tl && typeof tl.seconds === 'number') return tl.seconds * 1000;
  const id = String(heo.id || '').match(/^MTSK_(\d{13})/);
  return id ? Number(id[1]) : 0;
};
const laTaoHomNay = (heo) => {
  const ms = msTaoMaTai(heo);
  if (!ms) return false;
  const a = new Date(ms), b = new Date();
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
};

// ⭐ Xếp loại của mọi nái, tính 1 lần cho mỗi lần nhật ký thay đổi (không tính lại cho từng dòng khi cuộn)
let boNhoXepLoai = { nguon: null, kq: {} };
const layXepLoaiNai = (danhSachLichSu, maTai, luaGoc, parseToDateObject) => {
  if (boNhoXepLoai.nguon !== danhSachLichSu) {
    // Gom nhật ký theo mã tai 1 lần
    const theoMa = {};
    (Array.isArray(danhSachLichSu) ? danhSachLichSu : []).forEach((e) => {
      if (!e || !e.maTai) return;
      const m = String(e.maTai).trim().toUpperCase();
      (theoMa[m] = theoMa[m] || []).push(e);
    });
    boNhoXepLoai = { nguon: danhSachLichSu, theoMa, kq: {} };
  }
  const m = String(maTai || '').trim().toUpperCase();
  const khoa = `${m}|${luaGoc || ''}`;
  if (!(khoa in boNhoXepLoai.kq)) {
    const ds = boNhoXepLoai.theoMa[m];
    boNhoXepLoai.kq[khoa] = ds ? (tinhDanhGiaNai(ds, m, luaGoc, parseToDateObject).xepLoai || null) : null;
  }
  return boNhoXepLoai.kq[khoa];
};

const SowRegistryTab = ({
  currentTab, styles, parseToDateObject, formatStringtoVN, formatVNDate, WEB_APP_URL, userEmail,
  searchTxtTab2, setSearchTxtTab2, nhomNaiTab2, setNhomNaiTab2, danhSachLichSu, danhSachMaTai, setDanhSachMaTai, danhSachLuaHeo,
  mtMaTai, setMtMaTai, mtGiong, setMtGiong, mtLua, setMtLua,idsMoiTaoGanDay,
  setIsQuickAddModalVisible, setSelectedHeoDetail, setIsDetailModalVisible, setLoadingLichSuDe, setMangLichSuDeCuaTai, handleSaveMaTai, handleMtEditClick, setDongBoStatus, guiYeuCauMang, goiYMaTaiLoc, setGoiYMaTaiLoc, handleXemChiTietHeo, handleSaveNhieuMaTai
}) => {
  if (currentTab !== 'ma_tai') return null;

  // 🔎 Gom sự kiện mới nhất của TỪNG con nái đúng 1 lần duy nhất (thay vì quét lại danhSachLichSu mỗi khi cần biết 1 con)
  const banDoSuKienMoiNhat = {};
  if (Array.isArray(danhSachLichSu)) {
    const banDoTamThoi = {};
    danhSachLichSu.forEach(l => {
      if (!l || !l.maTai || l.actionType === "delete") return;
      const ma = l.maTai.toString().toUpperCase().trim();
      const t = parseToDateObject(l.ngay)?.getTime() || 0;
      const hienTai = banDoTamThoi[ma];
      if (!hienTai || t > hienTai.t || (t === hienTai.t && (l.id || "").toString() > (hienTai.id || "").toString())) {
        banDoTamThoi[ma] = { t, id: l.id, suKien: l.suKien };
      }
    });
    for (var maKey in banDoTamThoi) {
      banDoSuKienMoiNhat[maKey] = banDoTamThoi[maKey].suKien ? banDoTamThoi[maKey].suKien.toString().trim().normalize("NFC") : null;
    }
  }

  // ⚠️ Nái "cần theo dõi": đang thật sự Phối hoặc Đẻ, NHƯNG sự kiện mới nhất (tra bảng, không quét lại) lại là "Theo Dõi"
  const laNaiCanTheoDoi = (heo) => {
    if (!heo || !heo.maTai) return false;
    const tt = heo.trangThaiDienThoai ? heo.trangThaiDienThoai.toString().trim().normalize("NFC") : "";
    if (tt !== "Phối" && tt !== "Đẻ") return false;
    const skMoiNhat = banDoSuKienMoiNhat[heo.maTai.toString().toUpperCase().trim()];
    return !!skMoiNhat && skMoiNhat.toUpperCase() === "THEO DÕI";
  };

  // 🚨 Đếm số nái cần theo dõi ở từng nhóm — hiện dòng nhỏ ở cuối mỗi tab
  const soNaiPhoiCanTheoDoi = (global.danhSachCapNhatTrangThai || []).filter(heo => 
    heo && heo.trangThaiDienThoai && heo.trangThaiDienThoai.toString().trim().normalize("NFC") === "Phối" && laNaiCanTheoDoi(heo)
  ).length;
  const soNaiDeCanTheoDoi = (global.danhSachCapNhatTrangThai || []).filter(heo => 
    heo && heo.trangThaiDienThoai && heo.trangThaiDienThoai.toString().trim().normalize("NFC") === "Đẻ" && laNaiCanTheoDoi(heo)
  ).length;

  return (
    <View style={{ flex: 1, paddingBottom: 80, width: '100%' }}>
      {/* Ô tìm mã tai đã chuyển lên thanh cam trên đầu (App.js) */}

      <FlatList
        data={(global.danhSachCapNhatTrangThai || [])
          .filter(dongLoc => {
            if (!dongLoc || dongLoc.vuaNhapMoi === true) return false;
            if (searchTxtTab2 && searchTxtTab2.trim() !== "") {
              return (dongLoc.maTai ? dongLoc.maTai.toString().toLowerCase().trim() : "").includes(searchTxtTab2.toLowerCase().trim());
            }
            const trangThaiGocTho = dongLoc.trangThaiDienThoai || dongLoc.trangThai || "Theo Dõi";
            const chuoiTrangThaiChuan = trangThaiGocTho.toString().trim().normalize("NFC");

            if (nhomNaiTab2 === 'Cho Phoi') {
              const txtTrangThaiInHoa = chuoiTrangThaiChuan.toUpperCase().trim();
              return txtTrangThaiInHoa === "THEO DÕI" || txtTrangThaiInHoa === "THEO DOI" || 
                     txtTrangThaiInHoa === "CHỜ PHỐI" || txtTrangThaiInHoa === "CHO PHOI" || 
                     txtTrangThaiInHoa.includes("CAI") || txtTrangThaiInHoa.includes("LỐC") || 
                     txtTrangThaiInHoa.includes("LOC") || txtTrangThaiInHoa.includes("SẢY") || txtTrangThaiInHoa.includes("SAY");
            }
            if (nhomNaiTab2 === 'Phoi') return chuoiTrangThaiChuan === "Phối" || chuoiTrangThaiChuan === "PHỐI";
            if (nhomNaiTab2 === 'De') return chuoiTrangThaiChuan === "Đẻ" || chuoiTrangThaiChuan === "ĐỂ" || chuoiTrangThaiChuan === "ĐẺ";
            if (nhomNaiTab2 === 'Thai') return chuoiTrangThaiChuan === "Thải" || chuoiTrangThaiChuan === "THẢI";
            return false; 
          })
          .sort((a, b) => {
            if (nhomNaiTab2 === 'Cho Phoi') {
              const layTrongSoUuTien = (trangThai) => {
                if (trangThai === "Cai Sữa") return 1;
                if (trangThai === "Sảy Thai") return 2;
                if (trangThai === "Lốc") return 3;
                if (trangThai === "Theo Dõi") return 4;
                return 5;
              };
              let trongSoA = layTrongSoUuTien(a.trangThaiDienThoai);
              let trongSoB = layTrongSoUuTien(b.trangThaiDienThoai);
              if (trongSoA !== trongSoB) return trongSoA - trongSoB;
            } else if (nhomNaiTab2 === 'De') {
              // 🚨 Ghim nái "cần theo dõi" (đang nuôi con nhưng vừa bị đánh dấu Theo Dõi) lên đầu danh sách
              const uuTienA = laNaiCanTheoDoi(a) ? 0 : 1;
              const uuTienB = laNaiCanTheoDoi(b) ? 0 : 1;
              if (uuTienA !== uuTienB) return uuTienA - uuTienB;

              const layMocThoiGianDeAnToan = (m) => (!m || !m.ngayDeDongThoiGianThuc) ? 0 : (parseToDateObject(m.ngayDeDongThoiGianThuc)?.getTime() || 0);
              let mocA = layMocThoiGianDeAnToan(a); let mocB = layMocThoiGianDeAnToan(b);
              if (mocA === 0 && mocB !== 0) return 1; if (mocA !== 0 && mocB === 0) return -1;
              if (mocA !== mocB) return mocA - mocB;
            } else if (nhomNaiTab2 === 'Phoi') {
              // 🚨 Ghim nái "cần theo dõi" (đang bầu nhưng vừa bị đánh dấu Theo Dõi) lên đầu danh sách
              const uuTienA = laNaiCanTheoDoi(a) ? 0 : 1;
              const uuTienB = laNaiCanTheoDoi(b) ? 0 : 1;
              if (uuTienA !== uuTienB) return uuTienA - uuTienB;

              const layMocThoiGianDuSinhAnToan = (m) => {
                if (!m || !m.ngayDuKienDeMoi || m.ngayDuKienDeMoi.toString().trim() === "" || m.ngayDuKienDeMoi.toString().trim() === "---") return 0;
                return parseToDateObject(m.ngayDuKienDeMoi.toString().trim())?.getTime() || 0;
              };
              let mocA = layMocThoiGianDuSinhAnToan(a); let mocB = layMocThoiGianDuSinhAnToan(b);
              if (mocA === 0 && mocB !== 0) return 1; if (mocA !== 0 && mocB === 0) return -1;
              if (mocA !== mocB) return mocA - mocB;
            } else {
              const layMocThoiGianDuSinhAnToan = (m) => {
                if (!m || !m.ngayDuKienDeMoi || m.ngayDuKienDeMoi.toString().trim() === "" || m.ngayDuKienDeMoi.toString().trim() === "---") return 0;
                return parseToDateObject(m.ngayDuKienDeMoi.toString().trim())?.getTime() || 0;
              };
              let mocA = layMocThoiGianDuSinhAnToan(a); let mocB = layMocThoiGianDuSinhAnToan(b);
              if (mocA === 0 && mocB !== 0) return 1; if (mocA !== 0 && mocB === 0) return -1;
              if (mocA !== mocB) return mocA - mocB;
            }
            return (b.id ? b.id.toString() : "").localeCompare(a.id ? a.id.toString() : "");
          })
        }
        keyExtractor={(i) => i && i.id ? i.id.toString() : Math.random().toString()}
        contentContainerStyle={{ paddingBottom: 80 }}
        ListHeaderComponent={
          <View style={{ backgroundColor: '#ffffff', paddingBottom: 5 }}>
            {!searchTxtTab2 ? (
              <View>
                <View style={[styles.formFixedContainer, { backgroundColor: '#fffaf5', borderWidth: 1.2, borderColor: '#ffd3b6', borderRadius: 10, padding: 12, shadowColor: "#e65100", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.03, shadowRadius: 2, elevation: 1 }]}>
                  <View style={{ alignItems: 'center', marginBottom: 12, borderBottomWidth: 1, borderBottomColor: '#ffe5d4', paddingBottom: 6 }}>
                    <Text style={{ fontSize: 13, color: '#e65100', fontWeight: 'bold' }}>📌 TẠO MỚI HEO NÁI VÀO SỔ</Text>
                  </View>
                  
                  {/* THANH Ô NHẬP MÃ TAI VÀ GIỐNG HEO */}
                  <View style={[styles.rowInput, { marginBottom: 0, zIndex: 99 }]}>
                    <TextInput 
                      style={[styles.inputStandard, { flex: 1, marginBottom: 0, marginRight: 8, color: '#111111', backgroundColor: '#ffffff', borderColor: '#ffd3b6', height: 42, fontSize: 14, paddingVertical: 0, fontWeight: 'bold' }]} 
                      placeholder="Mã Tai" 
                      placeholderTextColor="#777777" 
                      value={mtMaTai} 
                      onChangeText={(text) => {
                        const txtChuan = text.toUpperCase();
                        setMtMaTai(txtChuan);
                        
                        const mangNaiHeoGoc = global.danhSachCapNhatTrangThai || [];
                        if (txtChuan.trim() === "") {
                          if (typeof setGoiYMaTaiLoc === 'function') setGoiYMaTaiLoc([]);
                        } else {
                          const mLocGoiY = mangNaiHeoGoc.filter(h => h && h.maTai && h.maTai.toString().toUpperCase().includes(txtChuan.trim()));
                          if (typeof setGoiYMaTaiLoc === 'function') {
                            setGoiYMaTaiLoc(mLocGoiY.slice(0, 4));
                          }
                        }
                      }} 
                      autoCapitalize="characters" 
                    />
                    <TextInput 
                      style={[styles.inputStandard, { flex: 1, marginBottom: 0, color: '#111111', backgroundColor: '#ffffff', borderColor: '#ffd3b6', height: 42, fontSize: 14, paddingVertical: 0 }]} 
                      placeholder="Giống heo" 
                      placeholderTextColor="#777777" 
                      value={mtGiong} 
                      onChangeText={setMtGiong} 
                    />
                  </View>

                  {/* 🚨 KHAY CẢNH BÁO MÃ SỐ CŨ ĐÃ TỒN TẠI TRONG SỔ (HIỂN THỊ THOÁNG ĐẸP) */}
                  {Array.isArray(goiYMaTaiLoc) && goiYMaTaiLoc.length > 0 && (
                    <View style={{ backgroundColor: '#ffffff', borderWidth: 1.5, borderColor: '#dc3545', borderRadius: 8, marginTop: 5, marginBottom: 10, overflow: 'hidden', shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 2.5, elevation: 3, zIndex: 100 }}>
                      <View style={{ backgroundColor: '#fff5f5', paddingVertical: 4, paddingHorizontal: 12, borderBottomWidth: 0.5, borderBottomColor: '#fbc48c' }}>
                        <Text style={{ fontSize: 10.5, color: '#dc3545', fontWeight: 'bold' }}>⚠️ CẢNH BÁO:Không được trùng, Nếu trùng hãy thêm kí tự để ghi nhớ!</Text>
                      </View>
                      {goiYMaTaiLoc.map((itemNai, nIdx) => {
                        const maTaiNaiChuan = itemNai.maTai || "---";
                        const ttDienThoai = itemNai.trangThaiDienThoai || "Chờ Phối";
                        
                        let nhanTrangThaiVn = "Chờ phối";
                        let mauTrangThai = "#666666";
                        if (ttDienThoai === "Phối") { nhanTrangThaiVn = "Đang bầu 🤰"; mauTrangThai = "#007bff"; }
                        else if (ttDienThoai === "Đẻ") { nhanTrangThaiVn = "Nuôi con 🍼"; mauTrangThai = "#28a745"; }
                        else if (ttDienThoai === "Cai Sữa") { nhanTrangThaiVn = "Cai sữa (Theo dõi)"; mauTrangThai = "#fd7e14"; }
                        else if (ttDienThoai === "Lốc") { nhanTrangThaiVn = "Lốc (Phối hỏng) ❌"; mauTrangThai = "#dc3545"; }
                        else if (ttDienThoai === "Sảy Thai") { nhanTrangThaiVn = "Sảy thai 🚨"; mauTrangThai = "#d946ef"; }
                        else if (ttDienThoai === "Thải") { nhanTrangThaiVn = "Đã thải loại ❌"; mauTrangThai = "#7f8c8d"; }

                        return (
                          <TouchableOpacity 
                            key={`sow_registry_suggest_${nIdx}`}
                            activeOpacity={0.8}
                            onPress={() => {
                              setSearchTxtTab2(maTaiNaiChuan.toUpperCase().trim());
                              setMtMaTai(""); 
                              if (typeof setGoiYMaTaiLoc === 'function') setGoiYMaTaiLoc([]); 
                              Keyboard.dismiss();
                              Alert.alert("Tìm kiếm nhanh", `Đã chuyển mã [ ${maTaiNaiChuan} ] lên thanh tìm kiếm phía trên để anh kiểm tra thông tin.`);
                            }}
                            style={{ paddingVertical: 9, paddingHorizontal: 12, backgroundColor: mtMaTai.trim().toUpperCase() === maTaiNaiChuan.toUpperCase() ? '#fff5f5' : '#ffffff', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: nIdx < goiYMaTaiLoc.length - 1 ? 0.5 : 0, borderBottomColor: '#fbc48c' }}
                          >
                            <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#111111' }}>🐖 Số tai: {maTaiNaiChuan}</Text>
                            <Text style={{ fontSize: 11.5, fontWeight: '700', color: mauTrangThai }}>{nhanTrangThaiVn}</Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  )}
                  {/* KHỐI CHỌN LỨA ĐỂ (PICKER TỰ CHẾ) */}
                  {(() => {
                    const laTrangThaiMoKhayMt = mtLua === "OPEN_MENU_MT_LUA";
                    let chuHienThiChuanMt = "Hậu Bị";
                    if (mtLua && mtLua.toString().trim() !== "" && mtLua !== "OPEN_MENU_MT_LUA") {
                      chuHienThiChuanMt = mtLua.toString().trim();
                    }

                    return (
                      <View style={{ width: '100%', backgroundColor: '#ffffff', marginTop: 10, zIndex: 10 }}>
                        <TouchableOpacity activeOpacity={0.8} onPress={() => setMtLua(laTrangThaiMoKhayMt ? chuHienThiChuanMt : "OPEN_MENU_MT_LUA")} style={{ height: 42, width: '100%', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 12, backgroundColor: '#ffffff', borderWidth: 1.2, borderColor: '#ffd3b6', borderRadius: 7 }}>
                          <Text style={{ color: '#111111', fontSize: 14, fontWeight: '700' }}>Lứa đẻ: {chuHienThiChuanMt}</Text>
                          <Text style={{ fontSize: 12, color: '#e65100' }}>{laTrangThaiMoKhayMt ? "▲" : "▼"}</Text>
                        </TouchableOpacity>
                        {laTrangThaiMoKhayMt && (
                          <View style={{ width: '100%', backgroundColor: '#ffffff', borderLeftWidth: 1.2, borderRightWidth: 1.2, borderBottomWidth: 1.2, borderColor: '#ffd3b6', borderBottomLeftRadius: 8, borderBottomRightRadius: 8, height: 180, marginTop: -1, overflow: 'hidden', zIndex: 10 }}>
                            <ScrollView nestedScrollEnabled={true} showsVerticalScrollIndicator={true} contentContainerStyle={{ paddingVertical: 2 }}>
                              <TouchableOpacity activeOpacity={0.7} onPress={() => setMtLua("Hậu Bị")} style={{ paddingVertical: 11, paddingHorizontal: 14, backgroundColor: chuHienThiChuanMt === "Hậu Bị" ? '#fffaf5' : '#ffffff', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: 0.5, borderBottomColor: '#f8f9fa' }}>
                                <Text style={{ fontSize: 14, color: chuHienThiChuanMt === "Hậu Bị" ? '#e65100' : '#888888', fontWeight: chuHienThiChuanMt === "Hậu Bị" ? '900' : '500', fontStyle: 'italic' }}>Mặc định (Hậu Bị)</Text>
                                {chuHienThiChuanMt === "Hậu Bị" && <Text style={{ fontSize: 12, color: '#e65100' }}>✓</Text>}
                              </TouchableOpacity>

                              {Array.isArray(danhSachLuaHeo) && danhSachLuaHeo.map((item, index) => {
                                const textDongSach = item.toString().trim();
                                if (textDongSach.includes("Chọn") || textDongSach.includes("chọn")) return null;
                                const laDongDangChon = chuHienThiChuanMt === textDongSach;
                                return (
                                  <TouchableOpacity key={`custom_mt_lua_inline_${index}`} activeOpacity={0.7} onPress={() => setMtLua(textDongSach)} style={{ paddingVertical: 11, paddingHorizontal: 14, backgroundColor: laDongDangChon ? '#fffaf5' : '#ffffff', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: index < danhSachLuaHeo.length - 1 ? 0.5 : 0, borderBottomColor: '#f8f9fa' }}>
                                    <Text style={{ fontSize: 14, color: laDongDangChon ? '#e65100' : '#111111', fontWeight: laDongDangChon ? '900' : '500' }}>{item}</Text>
                                    {laDongDangChon && <Text style={{ fontSize: 12, color: '#e65100' }}>✓</Text>}
                                  </TouchableOpacity>
                                );
                              })}
                            </ScrollView>
                          </View>
                        )}
                      </View>
                    );
                  })()}

                  {duocThem() ? (<>
                  <TouchableOpacity onPress={handleSaveMaTai} activeOpacity={0.5} style={{ backgroundColor: '#e65100', paddingVertical: 9, borderRadius: 6, alignItems: 'center', marginTop: 10 }}>
                    <Text style={{ color: '#ffffff', fontWeight: 'bold', fontSize: 14 }}>THÊM MÃ TAI MỚI VÀO SỔ</Text>
                  </TouchableOpacity>
                  {typeof handleSaveNhieuMaTai === 'function' && (
                    <ThemNhieuMaTai danhSachMaTai={danhSachMaTai} danhSachLuaHeo={danhSachLuaHeo} onLuu={handleSaveNhieuMaTai} />
                  )}
                  </>) : <NhanChiXem style={{ marginTop: 4, marginBottom: 0 }} />}
                </View>

{(() => {
  const maTaiHomNay = (Array.isArray(danhSachMaTai) ? danhSachMaTai : [])
    .filter(i => i && i.maTai && i.actionType !== 'mt_delete' && i.syncStatus !== 'delete' && laTaoHomNay(i))
    .sort((a, b) => msTaoMaTai(b) - msTaoMaTai(a));
  if (maTaiHomNay.length === 0) return null;
  return (                  <KhoiMaTaiHomNay so={maTaiHomNay.length} cacMa={maTaiHomNay.map((x) => x.maTai)}>
{maTaiHomNay.map((naiVuaThem, idx) => (                      <View key={`vuanhap_${naiVuaThem.id || idx}`} style={[{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#fffdf6', borderColor: '#fbc48c', opacity: naiVuaThem.syncStatus === "waiting" ? 0.45 : 1 }, styles.historyCard, { marginHorizontal: 0, marginTop: 4, padding: 10 }]}>
                        <View style={{ flex: 1 }}>
                          {naiVuaThem.syncStatus === "waiting" && <Text style={{ fontSize: 10, color: '#e65100', fontStyle: 'italic', marginBottom: 4 }}>Đang xử lý dữ liệu...</Text>}
                          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                            <Text style={{ fontSize: 13, color: '#666666' }}>Mã số vừa tạo: </Text>
                            <View style={{ backgroundColor: '#e7f1ff', paddingHorizontal: 6, paddingVertical: 1, borderRadius: 4, borderWidth: 0.5, borderColor: '#b8daff' }}>
                              <Text style={{ color: '#007bff', fontWeight: 'bold', fontSize: 13 }}>{naiVuaThem.maTai || "---"}</Text>
                            </View>
                          </View>
                          <Text style={[styles.cardBody, { color: '#333333' }]} numberOfLines={1}>
                            Giống: <Text style={{ fontWeight: '600' }}>{naiVuaThem.giong || "---"}</Text> | Lứa gốc: <Text style={{ fontWeight: 'bold', color: '#e83e8c' }}>{naiVuaThem.luaGoc || naiVuaThem.nhom || naiVuaThem.lua || "Hậu bị"}</Text>
                          </Text>
                        </View>
                      </View>
                    ))}
                  </KhoiMaTaiHomNay>
  );
})()}
              </View>
            ) : null}
            <View style={{ flexDirection: 'row', paddingHorizontal: 15, marginTop: 8, marginBottom: 10, gap: 5 }}>
              {/* NÚT 1: THEO DÕI / CHỜ PHỐI */}
              <TouchableOpacity 
                onPress={() => setNhomNaiTab2('Cho Phoi')} 
                style={{ flex: 1, backgroundColor: nhomNaiTab2 === 'Cho Phoi' ? '#e65100' : '#f2f2f2', paddingVertical: 6, borderRadius: 12, alignItems: 'center', justifyContent: 'center', minHeight: 52 }}
              >
                <Text style={{ color: nhomNaiTab2 === 'Cho Phoi' ? '#ffffff' : '#666666', fontSize: 11, fontWeight: '600', textAlign: 'center' }}>Theo Dõi / Chờ Phối</Text>
                <Text style={{ color: nhomNaiTab2 === 'Cho Phoi' ? '#ffffff' : '#e65100', fontSize: 14, fontWeight: '900', marginTop: 2, textAlign: 'center' }}>
                  {(() => { 
                    const danhSachGoc = global.danhSachCapNhatTrangThai || []; 
                    return String(danhSachGoc.filter(dongLoc => { 
                      if (!dongLoc || dongLoc.vuaNhapMoi === true) return false; 
                      const st = (dongLoc.trangThaiDienThoai || dongLoc.trangThai || "Theo Dõi").toString().trim().toUpperCase(); 
                      return st === "THEO DÕI" || st === "THEO DOI" || st === "CHỜ PHỐI" || st === "CHO PHOI" || st === "CAI SỮA" || st === "CAI SUA" || st === "LỐC" || st === "LOC" || st === "SẢY THAI" || st === "SAY THAI"; 
                    }).length); 
                  })()}
                </Text>
              </TouchableOpacity>

              {/* NÚT 2: MANG THAI */}
              <TouchableOpacity 
                onPress={() => setNhomNaiTab2('Phoi')} 
                style={{ flex: 1, backgroundColor: nhomNaiTab2 === 'Phoi' ? '#e65100' : '#f2f2f2', paddingVertical: 6, borderRadius: 12, alignItems: 'center', justifyContent: 'center', minHeight: 52 }}
              >
                <Text style={{ color: nhomNaiTab2 === 'Phoi' ? '#ffffff' : '#666666', fontSize: 11, fontWeight: '600', textAlign: 'center' }}>Mang Thai</Text>
                <Text style={{ color: nhomNaiTab2 === 'Phoi' ? '#ffffff' : '#007bff', fontSize: 14, fontWeight: '900', marginTop: 2, textAlign: 'center' }}>
                  {(() => { 
                    const danhSachGoc = global.danhSachCapNhatTrangThai || []; 
                    return String(danhSachGoc.filter(dongLoc => { 
                      if (!dongLoc || dongLoc.vuaNhapMoi === true) return false; 
                      const st = (dongLoc.trangThaiDienThoai || dongLoc.trangThai || "").toString().trim().toUpperCase(); 
                      return st === "PHỐI" || st === "PHOI" || st === "ĐÃ PHỐI" || st === "DA PHOI"; 
                    }).length); 
                  })()}
                </Text>
              </TouchableOpacity>

              {/* NÚT 3: NUÔI CON */}
              <TouchableOpacity 
                onPress={() => setNhomNaiTab2('De')} 
                style={{ flex: 1, backgroundColor: nhomNaiTab2 === 'De' ? '#e65100' : '#f2f2f2', paddingVertical: 6, borderRadius: 12, alignItems: 'center', justifyContent: 'center', minHeight: 52 }}
              >
                <Text style={{ color: nhomNaiTab2 === 'De' ? '#ffffff' : '#666666', fontSize: 11, fontWeight: '600', textAlign: 'center' }}>Nuôi Con</Text>
                <Text style={{ color: nhomNaiTab2 === 'De' ? '#ffffff' : '#28a745', fontSize: 14, fontWeight: '900', marginTop: 2, textAlign: 'center' }}>
                  {(() => { 
                    const danhSachGoc = global.danhSachCapNhatTrangThai || []; 
                    return String(danhSachGoc.filter(dongLoc => { 
                      if (!dongLoc || dongLoc.vuaNhapMoi === true) return false; 
                      const st = (dongLoc.trangThaiDienThoai || dongLoc.trangThai || "").toString().trim().toUpperCase(); 
                      return st === "ĐẺ" || st === "DE" || st === "ĐANG ĐẺ" || st === "DANG DE"; 
                    }).length); 
                  })()}
                </Text>
              </TouchableOpacity>

              {/* NÚT 4: ĐÃ THẢI */}
              <TouchableOpacity 
                onPress={() => setNhomNaiTab2('Thai')} 
                style={{ flex: 1, backgroundColor: nhomNaiTab2 === 'Thai' ? '#6c757d' : '#f2f2f2', paddingVertical: 6, borderRadius: 12, alignItems: 'center', justifyContent: 'center', minHeight: 52 }}
              >
                <Text style={{ color: nhomNaiTab2 === 'Thai' ? '#ffffff' : '#666666', fontSize: 11, fontWeight: '600', textAlign: 'center' }}>Đã Thải</Text>
                <Text style={{ color: nhomNaiTab2 === 'Thai' ? '#ffffff' : '#dc3545', fontSize: 14, fontWeight: '900', marginTop: 2, textAlign: 'center' }}>
                  {(() => { 
                    const danhSachGoc = global.danhSachCapNhatTrangThai || []; 
                    return String(danhSachGoc.filter(dongLoc => { 
                      if (!dongLoc || dongLoc.vuaNhapMoi === true) return false; 
                      const st = (dongLoc.trangThaiDienThoai || dongLoc.trangThai || "").toString().trim().toUpperCase(); 
                      return st === "THẢI" || st === "THAI" || st === "THẢI LOẠI" || st === "THAI LOAI"; 
                    }).length); 
                  })()}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        }
              renderItem={({ item }) => {
          if (!item || !item.maTai) return null;
          return (
            <View style={[{ flexDirection: 'column', padding: 12 }, styles.historyCard, item.syncStatus === "waiting" && { backgroundColor: '#fef1d6', borderColor: '#fbc48c', opacity: 0.4 }]}>
              
              {/* === TẦNG 1: THÀNH PHẦN CHIA ĐÔI NGANG (CỘT THÔNG TIN & CỘT NÚT BẤM) === */}
              <View style={{ flexDirection: 'row', alignItems: 'center', width: '100%' }}>
                
                {/* 1.1 CỘT TRÁI (flex: 1): CHỨA LÝ LỊCH VÀ KHỐI GHI CHÚ ĐI KÈM */}
                <View style={{ flex: 1, paddingRight: 8 }}>
                   <TouchableOpacity 
                    activeOpacity={0.6}
                    style={{ width: '100%' }}
                    onPress={() => {
                      if (typeof handleXemChiTietHeo === 'function') {
                        handleXemChiTietHeo(item);
                      }
                    }}
                  >
                    {/* Hàng 1: Mã số nái */}
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
                      <Text style={{ fontSize: 13, color: '#666666', fontWeight: '500' }}>Mã số: </Text>
                      <View style={{ backgroundColor: '#e7f1ff', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, borderWidth: 0.5, borderColor: '#b8daff' }}>
                        <Text style={{ color: '#007bff', fontWeight: 'bold', fontSize: 13 }}>{item.maTai || "---"}</Text>
                      </View>
                      <View style={{ marginLeft: 'auto' }}>
                        {item.syncStatus === "waiting" ? (
                          <Text style={{ fontSize: 11, color: '#e65100', fontWeight: '600', fontStyle: 'italic' }}>Đang tạo...</Text>
                        ) : (
laTaoHomNay(item) ? <Text style={{ fontSize: 11, color: '#28a745', fontWeight: '600' }}>Đã vào sổ</Text> : null                        )}
                      </View>
                    </View>
                    
                    {/* Hàng 2: Giống và Lứa đẻ */}
                    <Text style={[styles.cardBody, { color: '#333333', marginBottom: 4 }]} numberOfLines={1}>
                      Giống: <Text style={{ fontWeight: '600' }}>{item.giong || "---"}</Text> | Lứa: <Text style={{ fontWeight: 'bold', color: '#e83e8c' }}>{item.luaHienThiThongMinh || item.lua || "---"}</Text>{(() => { const xl = layXepLoaiNai(danhSachLichSu, item.maTai, item.luaGoc || item.nhom, parseToDateObject); return xl ? <Text style={{ fontWeight: '900', color: xl.mau }}>{` (${xl.ma})`}</Text> : null; })()}
                    </Text>
                    
                    {/* ⚠️ NHẮC NHỞ: nái này đang mang thai/nuôi con nhưng vừa được đánh dấu Theo Dõi trong nhật ký gần nhất */}
                    {laNaiCanTheoDoi(item) && (
                      <View style={{ backgroundColor: '#fff3cd', borderWidth: 1, borderColor: '#ffe69c', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4, marginBottom: 5, alignSelf: 'flex-start' }}>
                        <Text style={{ fontSize: 11, color: '#856404', fontWeight: '700' }}>⚠️ Đang đánh dấu Theo Dõi — cần kiểm tra</Text>
                      </View>
                    )}

                    {/* Hàng 3: Trạng thái sinh sản thực tế */}
                    <Text style={{ fontSize: 13, color: '#111111', fontWeight: '500', marginBottom: 4 }}>
                      Trạng Thái: <Text style={{ 
                        fontWeight: 'bold', 
                        color: item.trangThaiDienThoai === "Phối" ? '#007bff' : 
                               item.trangThaiDienThoai === "Đẻ" ? '#28a745' : 
                               item.trangThaiDienThoai === "Thải" ? '#dc3545' : 
                               item.trangThaiDienThoai === "Cai Sữa" ? '#fd7e14' :
                               item.trangThaiDienThoai === "Lốc" ? '#dc3545' : 
                               item.trangThaiDienThoai === "Sảy Thai" ? '#d946ef' : 
                               '#666666' 
                      }}>
                        {(() => {
                          if (item.trangThaiDienThoai === "Phối") return "Đang bầu";
                          if (item.trangThaiDienThoai === "Đẻ") return "Nuôi con";
                          if (item.trangThaiDienThoai === "Thải") return "Đã Thải";
                          if (item.trangThaiDienThoai === "Cai Sữa") return "Cai Sữa (Theo dõi)";
                          if (item.trangThaiDienThoai === "Lốc") return "Lốc (Phối hỏng)";
                          if (item.trangThaiDienThoai === "Sảy Thai") return "Sảy Thai";
                          return "Theo dõi";
                        })()}
                      </Text>
                    </Text>

                    {/* Số ngày Cai Sữa / Lốc / Sảy Thai */}
                    {(item.trangThaiDienThoai === "Cai Sữa" || item.trangThaiDienThoai === "Lốc" || item.trangThaiDienThoai === "Sảy Thai") && (
                      <View style={{ marginTop: 2, borderTopWidth: 0.5, borderTopColor: '#e9ecef', paddingTop: 4 }}>
                        <Text style={{ fontSize: 12.5, color: '#555555' }}>
                          {item.trangThaiDienThoai === "Cai Sữa" ? "Số ngày cai sữa: " : (item.trangThaiDienThoai === "Lốc" ? "Số ngày lốc: " : "Số ngày sảy thai: ")}
                          <Text style={{ color: '#dc3545', fontWeight: '700' }}>
                            {(() => {
                              const maTaiInHoa = item.maTai ? item.maTai.toString().toUpperCase().trim() : "";
                              const mangHanhDongNai = Array.isArray(danhSachLichSu)
                                ? danhSachLichSu.filter(sk => sk && sk.maTai && sk.maTai.toString().toUpperCase().trim() === maTaiInHoa && sk.suKien === item.trangThaiDienThoai && sk.actionType !== "delete")
                                : [];
                              mangHanhDongNai.sort((a, b) => (parseToDateObject(b.ngay)?.getTime() || 0) - (parseToDateObject(a.ngay)?.getTime() || 0));
                              const ngaySuKienGoc = mangHanhDongNai.length > 0 ? mangHanhDongNai[0].ngay : (item.ngayCaiSuaCotKhat || item.ngayDeCotJ || "---");
                              const dSuKien = parseToDateObject(ngaySuKienGoc);
                              if (!dSuKien) return "---";
                              const dNay = new Date(); dNay.setHours(0, 0, 0, 0);
                              const khoangCachNgay = Math.floor((dNay.getTime() - dSuKien.getTime()) / 86400000);
                              if (khoangCachNgay === 0) return "Hôm nay";
                              return khoangCachNgay > 0 ? `${khoangCachNgay} ngày` : "0 ngày";
                            })()}
                          </Text>
                        </Text>
                      </View>
                    )}

                    {/* Số ngày đã đẻ nuôi con */}
                    {item.trangThaiDienThoai === "Đẻ" && item.ngayDeDongThoiGianThuc && item.ngayDeDongThoiGianThuc.toString().trim() !== "" && item.ngayDeDongThoiGianThuc.toString().trim() !== "---" && (
                      <View style={{ marginTop: 2, borderTopWidth: 0.5, borderTopColor: '#e9ecef', paddingTop: 4 }}>
                        <Text style={{ fontSize: 12.5, color: '#555555' }}>
                          Số ngày đã đẻ: <Text style={{ color: '#28a745', fontWeight: '700' }}>
                            {(() => {
                              const dDe = parseToDateObject(item.ngayDeDongThoiGianThuc);
                              if (!dDe) return "---";
                              const dNay = new Date(); dNay.setHours(0, 0, 0, 0);
                              const khoangCachNgay = Math.floor((dNay.getTime() - dDe.getTime()) / 86400000);
                              return khoangCachNgay === 0 ? "Hôm nay" : (khoangCachNgay > 0 ? `${khoangCachNgay} ngày` : "0 ngày");
                            })()}
                          </Text>
                        </Text>
                      </View>
                    )}

                    {/* Chu kỳ mang thai */}
                    {item.trangThaiDienThoai === "Phối" && (
                      <View style={{ marginTop: 2, borderTopWidth: 0.5, borderTopColor: '#e9ecef', paddingTop: 4, gap: 2 }}>
                        {item.ngayPhoiDong && item.ngayPhoiDong.toString().trim() !== "---" && (
<Text style={{ fontSize: 12.5, color: '#555555' }}>
  Ngày phối giống:{" "}
  <Text style={{ color: '#111111', fontWeight: '700' }}>
    {formatStringtoVN(item.ngayPhoiDong)}
    {(() => {
      try {
        const dateChonObj = parseToDateObject(item.ngayPhoiDong);
        if (!dateChonObj) return "";

        // 🧠 THUẬT TOÁN TÍNH CHÍNH XÁC TUẦN LỊCH TRONG NĂM CỦA NGÀY ĐÓ
        const ngayThuNamCuaTuan = new Date(dateChonObj.valueOf());
        const thuHienTai = dateChonObj.getDay();
        const thuChuanHienTai = thuHienTai === 0 ? 7 : thuHienTai;
        
        ngayThuNamCuaTuan.setDate(ngayThuNamCuaTuan.getDate() + 4 - thuChuanHienTai);
        const ngayDauNamObj = new Date(ngayThuNamCuaTuan.getFullYear(), 0, 1);
        const khoangCachMs = ngayThuNamCuaTuan.getTime() - ngayDauNamObj.getTime();
        const soNgayTroiQua = Math.floor(khoangCachMs / 86400000);
        const soTuanLich = Math.ceil((soNgayTroiQua + 1) / 7);

        return (soTuanLich > 0 && soTuanLich <= 54) ? ` (Tuần Phối ${soTuanLich})` : "";
      } catch (err) {
        return "";
      }
    })()}
  </Text>
</Text>
                        )}
                        {item.ngayDuKienDeMoi && item.ngayDuKienDeMoi.toString().trim() !== "---" && (
<Text style={{ fontSize: 12.5, color: '#555555' }}>
  Dự kiến đẻ:{" "}
  <Text style={{ color: '#e65100', fontWeight: '700' }}>
    {formatStringtoVN(item.ngayDuKienDeMoi)}
    {(() => {
      try {
        const dateChonObj = parseToDateObject(item.ngayDuKienDeMoi);
        if (!dateChonObj) return "";

        // 🧠 THUẬT TOÁN TÍNH CHÍNH XÁC TUẦN LỊCH TRONG NĂM CỦA NGÀY DỰ KIẾN ĐẺ
        const ngayThuNamCuaTuan = new Date(dateChonObj.valueOf());
        const thuHienTai = dateChonObj.getDay();
        const thuChuanHienTai = thuHienTai === 0 ? 7 : thuHienTai;
        
        ngayThuNamCuaTuan.setDate(ngayThuNamCuaTuan.getDate() + 4 - thuChuanHienTai);
        const ngayDauNamObj = new Date(ngayThuNamCuaTuan.getFullYear(), 0, 1);
        const khoangCachMs = ngayThuNamCuaTuan.getTime() - ngayDauNamObj.getTime();
        const soNgayTroiQua = Math.floor(khoangCachMs / 86400000);
        const soTuanLich = Math.ceil((soNgayTroiQua + 1) / 7);

        return (soTuanLich > 0 && soTuanLich <= 54) ? ` (Tuần Đẻ ${soTuanLich})` : "";
      } catch (err) {
        return "";
      }
    })()}
  </Text>
</Text>
                        )}
                        {item.ngayPhoiDong && item.ngayPhoiDong.toString().trim() !== "---" && (
                          <Text style={{ fontSize: 12.5, color: '#555555' }}>
                            Số ngày bầu: <Text style={{ color: '#007bff', fontWeight: 'bold' }}>
                              {(() => {
                                const ngayPhoi = parseToDateObject(item.ngayPhoiDong);
                                if (!ngayPhoi) return "---";
                                const ngayHomNay = new Date(); ngayHomNay.setHours(0, 0, 0, 0);
                                const soNgayBau = Math.floor((ngayHomNay.getTime() - ngayPhoi.getTime()) / 86400000);
                                return soNgayBau <= 0 ? "Mới Phối" : `${soNgayBau} ngày`;
                              })()}
                            </Text>
                          </Text>
                        )}
                      </View>
                    )}
                  </TouchableOpacity>
                  {/* 🎯 BẢN VÁ THÔNG MINH: Hiện ghi chú đổ dọc phía dưới dòng Trạng Thái nhưng vẫn nằm trọn ở Cột Trái */}
                  {nhomNaiTab2 === 'Cho Phoi' && (
                    <View style={{ marginTop: 6, paddingTop: 6, borderTopWidth: 0.5, borderTopColor: '#eef2f5', width: '100%' }}>
                      {(() => {
                        const maTaiInHoa = item.maTai ? item.maTai.toString().toUpperCase().trim() : "";
                        
                        // 1. Gom toàn bộ lịch sử thô của nái này
                        const mangNhatKyRieng = Array.isArray(danhSachLichSu)
                          ? danhSachLichSu.filter(sk => sk && sk.maTai && sk.maTai.toString().toUpperCase().trim() === maTaiInHoa && sk.actionType !== "delete")
                          : [];
                        
                        // 2. Sắp xếp thời gian: sự kiện nào mới tạo gần đây nhất sẽ nhảy lên đầu mảng
                        mangNhatKyRieng.sort((a, b) => {
                          const tA = parseToDateObject(a.ngay) ? parseToDateObject(a.ngay).getTime() : 0;
                          const tB = parseToDateObject(b.ngay) ? parseToDateObject(b.ngay).getTime() : 0;
                          if (tB !== tA) return tB - tA;
                          return (b.id ? b.id.toString() : "").localeCompare(a.id ? a.id.toString() : "");
                        });

                        // 3. 🛠️ BỘ ĐIỀU TỐI ƯU: Bỏ qua dòng trống, tìm dòng gần nhất THỰC SỰ CÓ CHỮ ở ô ghi chú
                        const dongCoGhiChuGanNhat = mangNhatKyRieng.find(sk => sk && sk.ghiChu && sk.ghiChu.toString().trim() !== "");
                        const chuoiGhiChuHienThi = dongCoGhiChuGanNhat ? dongCoGhiChuGanNhat.ghiChu.toString().trim() : "";

                        if (chuoiGhiChuHienThi === "") {
                          return (
                            <Text style={{ fontSize: 12, color: '#95a5a6', fontStyle: 'italic' }}>
                              Ghi chú: <Text style={{ fontWeight: '500', color: '#95a5a6' }}>(Trống)</Text>
                            </Text>
                          );
                        }

                        return (
                          <Text style={{ fontSize: 12, color: '#d35400', fontWeight: '500' }} numberOfLines={2}>
                            Ghi chú: <Text style={{ color: '#2c3e50', fontWeight: 'bold' }}>{chuoiGhiChuHienThi}</Text> 
                            <Text style={{ fontSize: 9.5, color: '#7f8c8d', fontWeight: 'normal' }}> ({dongCoGhiChuGanNhat.suKien} - {dongCoGhiChuGanNhat.ngay})</Text>
                          </Text>
                        );
                      })()}
                    </View>
                  )}
                </View> 
                {/* Đóng vách độc lập của Cột trái 1.1 */}

                {/* 1.2 CỘT PHẢI: CỤM NÚT BẤM SỬA VÀ XÓA CỐ ĐỊNH LỀ PHẢI CHỐNG XÔ LỆCH ĐÈ CHỮ */}
                <View style={{ flexDirection: 'column', gap: 6, minWidth: 60, justifyContent: 'center' }}>{duocSuaXoa(item) && (<>
                  <TouchableOpacity onPress={() => handleMtEditClick(item)} style={{ backgroundColor: '#ffc107', paddingVertical: 6, paddingHorizontal: 10, borderRadius: 5, alignItems: 'center' }}>
                    <Text style={{ color: '#000000', fontWeight: 'bold', fontSize: 12 }}>Sửa</Text>
                  </TouchableOpacity>
                  <TouchableOpacity 
                    onPress={() => {
                      Alert.alert("Xác nhận", `Xóa mã tai [${item.maTai}] khỏi sổ đàn vĩnh viễn?`, [
                        { text: "Hủy" },
                        { 
                          text: "Xóa", 
                          onPress: async () => {
                            if (chanNeuKhongDuQuyen('xoa', item)) return; // 🔐
                            setDongBoStatus(`⏳ Đang xóa tai: ${item.maTai}...`);
                            setDanhSachMaTai(prev => prev.filter(i => i.id !== item.id));
                            const { db } = require('./FirebaseConfig');
                            const { doc, deleteDoc } = require('firebase/firestore');
                            try {
                              await deleteDoc(doc(db, "Danh_Sach_Ma_Tai", item.id));
                              setDongBoStatus('✅ Đã xóa Mã Tai khỏi sổ đàn thành công!');
                            } catch (errorRef) {
                              console.error("❌ Lỗi xóa nái Firestore:", errorRef);
                              setDongBoStatus('⚠️ Lỗi kết nối đám mây lán trại');
                            }
                          } 
                        }
                      ]);
                    }}
                    style={{ backgroundColor: '#dc3545', paddingVertical: 6, paddingHorizontal: 10, borderRadius: 5, alignItems: 'center' }}
                  >
                    <Text style={{ color: '#ffffff', fontWeight: 'bold', fontSize: 12 }}>Xóa</Text>
                  </TouchableOpacity>
</>)}
                </View>

              </View>
       
            </View> 
         
          );
        }}
        ListEmptyComponent={
          <View style={{ padding: 30, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontSize: 14, color: '#888888', fontStyle: 'italic', textAlign: 'center' }}>
              {nhomNaiTab2 === 'Phoi' ? "🤰 Không có Nái nào đang mang thai" : (nhomNaiTab2 === 'Cho Phoi' ? "💢 Không có Nái nào chờ phối" : (nhomNaiTab2 === 'De' ? "🍼 Không có Nái nào đang nuôi con" : "❌ Không có Nái nào đã thải"))}
            </Text>
          </View>
        }
      />
       {nhomNaiTab2 === 'Phoi' && soNaiPhoiCanTheoDoi > 0 && (
        <View style={{ paddingVertical: 8, paddingHorizontal: 15, backgroundColor: '#fff3cd', borderTopWidth: 1, borderTopColor: '#ffe69c' }}>
          <Text style={{ fontSize: 12, color: '#856404', fontWeight: '700', textAlign: 'center' }}>
            ⚠️ Có {soNaiPhoiCanTheoDoi} nái cần theo dõi
          </Text>
        </View>
      )}
      {nhomNaiTab2 === 'De' && soNaiDeCanTheoDoi > 0 && (
        <View style={{ paddingVertical: 8, paddingHorizontal: 15, backgroundColor: '#fff3cd', borderTopWidth: 1, borderTopColor: '#ffe69c' }}>
          <Text style={{ fontSize: 12, color: '#856404', fontWeight: '700', textAlign: 'center' }}>
            ⚠️ Có {soNaiDeCanTheoDoi} nái đang nuôi con cần theo dõi
          </Text>
        </View>
      )}
    </View>
  );
};

export default SowRegistryTab;