import React from 'react';
import { View, FlatList, TouchableOpacity, ScrollView, Alert, Platform, Modal, Dimensions } from 'react-native';
import { Text, TextInput } from './ChuCoDinh';
import { KhungChupAnh, HangAnh } from './AnhChup'; // 📷 // 🔠 Text / TextInput có chỉnh cỡ chữ theo Cài đặt
import DateTimePickerModal from "react-native-modal-datetime-picker";
import { NhanNguoiNhap, NhanChiXem, duocThem, duocSuaXoa } from './nguoiNhap'; // ✍️ Hiện "Nhập bởi" + 🔐 quyền

const DataEntryTab = ({
  currentTab,
  styles,
  formatVNDate,
  parseToDateObject,
  
  // Hệ thống State tìm kiếm và Form nhập liệu nhận từ App.js
  searchTxtTab1, setSearchTxtTab1,
  danhSachLichSu, setDanhSachLichSu,
  danhSachMaTai, danhSachSuKien,
  ngayHienThi, setNgayHienThi,
  isDatePickerVisible, setDatePickerVisibility,
  maTai, setMaTai,
  goiYMaTaiLoc, setGoiYMaTaiLoc,
  suKien, setSuKien,
  soHeo, setSoHeo,
  khoThai, setKhoThai,
  coiCoc, setCoiCoc,
  chetNgop, setChetNgop,
  chonNuoi, setChonNuoi,
  ghiChu, setGhiChu,
  
  // Trạng thái gác cổng sự kiện và kiểm soát ẩn hiện Form nhanh
  laSuKienBanHeo, canNhapSoHeo, isOpenSuKien, setIsOpenSuKien,
  userEmail,
  
  // Các hàm điều khiển Pop-up bổ trợ và hàm kết nối Cloud gốc
  setIsQuickAddModalVisible,
  handleSaveNew,
  anhNhapLieu, setAnhNhapLieu, // 📷 ảnh chụp kèm sự kiện (không bắt buộc)
  handleEditClick,
  handleXemChiTietHeo,
  tinhNgayDuKienDe,
  setDongBoStatus,
  guiYeuCauMang,
  handleXoaNhatKyChuDong,
  filterSuKienTab1, setFilterSuKienTab1,
  filterNgayTab1, setFilterNgayTab1,
  isFilterDatePickerVisible, setFilterDatePickerVisible
}) => {
  if (currentTab !== 'nhap_lieu') return null;

  const [sortMode, setSortMode] = React.useState('thu_tu_nhap'); // Mặc định ban đầu: 'thu_tu_nhap' hoặc 'ngay_thang'
const [toaDoONhap, setToaDoONhap] = React.useState({ x: 0, y: 0, width: 0, height: 0 });
const refONhapInput = React.useRef(null);

  return (
    <View style={{ flex: 1, paddingBottom: 80, width: '100%' }}>
      
      
     <FlatList 
 keyboardDismissMode="on-drag" // 🌟 VẠN NĂNG: Vuốt nhẹ màn hình là ẩn bàn phím ngay, cực mượt
        automaticallyAdjustKeyboardInsets // iOS: bàn phím mở thì tự chừa chỗ, ô tra cứu không bị che
        keyboardShouldPersistTaps="handled" // 🌟 Giúp bấm các nút Sửa/Xóa nhạy bén kể cả khi bàn phím đang mở
        
          // Lọc sạch các dòng rác và dòng sự kiện heo thịt để thu về Nhật ký heo nái sạch
          data={(() => {
  let nhatKyFiltered = danhSachLichSu
    .filter(i => i && i.actionType !== "delete")
    .filter(i => i && i.suKien !== "Nhập Đàn" && i.suKien !== "Hao Hụt" && i.suKien !== "Bán");

  if (searchTxtTab1) {
    nhatKyFiltered = nhatKyFiltered.filter(i => i && i.maTai && i.maTai.toLowerCase().includes(searchTxtTab1.toLowerCase()));
  }

  // 🌟 BẢN VÁ 1: LỌC THEO SỰ KIỆN (NẾU KHÁCH CHỌN KHÁC 'ALL')
  if (filterSuKienTab1 && filterSuKienTab1 !== 'ALL') {
    nhatKyFiltered = nhatKyFiltered.filter(i => i && i.suKien === filterSuKienTab1);
  }

  // 🌟 BẢN VÁ 2: LỌC THEO KHỚP NGÀY THÁNG CHỌN RIÊNG
  if (filterNgayTab1) {
    nhatKyFiltered = nhatKyFiltered.filter(i => i && i.ngay && i.ngay.toString().includes(filterNgayTab1));
  }


          // 🧠 THUẬT TOÁN ĐIỀU PHỐI ĐẢO TRỤC THỜI GIAN THEO BIẾN SORTMODE NGOÀI RAM DI ĐỘNG (BẢN CHUẨN ĐẾT VẠN NĂNG)
          nhatKyFiltered.sort((a, b) => {
            // 💡 Cửa gác vạn năng: Dòng nào mới nhập tinh đang nằm ở khay chờ mạng, ép nảy phốc lên đầu App lập tức 0 giây!
            if (a.syncStatus === 'waiting' && b.syncStatus !== 'waiting') return -1;
            if (b.syncStatus === 'waiting' && a.syncStatus !== 'waiting') return 1;

            if (sortMode === 'thu_tu_nhap') {
              // 🎯 CHẾ ĐỘ A: XẾP THỨ TỰ NHẬP (Quét ngược từ dưới đáy file Excel dán lên đỉnh đầu hàng App)
              // Dòng nào nằm cuối mảng danhSachLichSu (vừa mới gõ xong mang index lớn hơn) tự động vọt lên đầu 100%
              return danhSachLichSu.indexOf(b) - danhSachLichSu.indexOf(a);
            } else {
              // 🎯 CHẾ ĐỘ B: XẾP THEO NGÀY THÁNG SỔ TAY TRẠI
              const quyDoiThoiGian = (item) => {
                if (!item || !item.ngay) return 0;
                try {
                  let ngayGoc = item.ngay.toString().trim();
                  if (ngayGoc.includes('/')) {
                    // Cắt chính xác mảng chuỗi ngày dd/mm/yyyy chuẩn cơ số 10
                    let p = ngayGoc.substring(0, 10).split('/');
                    if (p.length === 3) {
                      const dObj = new Date(parseInt(p[2], 10), parseInt(p[1], 10) - 1, parseInt(p[0], 10));
                      return !isNaN(dObj.getTime()) ? dObj.getTime() : 0;
                    }
                  }
                  let timestamp = Date.parse(ngayGoc);
                  return isNaN(timestamp) ? 0 : timestamp;
                } catch (e) { return 0; }
              };

              const timeA = quyDoiThoiGian(a); 
              const timeB = quyDoiThoiGian(b);
              
              if (timeB !== timeA) return timeB - timeA; // Ngày gần nhất nhảy lên đầu hàng
              // Nếu trùng khít ngày tháng thực tế, dòng nào vừa nhập sau (ở đáy file) vẫn ưu tiên xếp lên trên đỉnh đầu
              return danhSachLichSu.indexOf(b) - danhSachLichSu.indexOf(a);
            }
          });

          return nhatKyFiltered;
        })()} 
        keyExtractor={(i) => i.id} 
        contentContainerStyle={{ paddingBottom: 80 }} 
        // 🔍 CHỐNG NHẢY MÀN HÌNH KHI TRA CỨU: gõ mã tai làm danh sách ngắn lại -> nội dung tụt thấp hơn chỗ đang cuộn
        // -> màn hình bị kéo giật lên. Khi đang tra cứu / lọc, chèn 1 khoảng trống cao bằng màn hình ở cuối danh sách
        // để chiều cao luôn đủ, ô tìm kiếm đứng yên đúng chỗ.
        ListFooterComponent={(searchTxtTab1 || (filterSuKienTab1 && filterSuKienTab1 !== 'ALL') || filterNgayTab1)
          ? <View style={{ height: Dimensions.get('window').height }} />
          : null}

        ListHeaderComponent={
    
            <View style={{ backgroundColor: '#ffffff', paddingBottom: 5 }}>
              <View style={[styles.formFixedContainer, { backgroundColor: '#eefaf1', borderWidth: 1.5, borderColor: '#ff9f5a', borderBottomWidth: 1.5, borderBottomColor: '#ff9f5a', borderRadius: 14, padding: 12, paddingTop: 0, marginHorizontal: 8, marginTop: 8, overflow: 'hidden', shadowColor: "#e65100", shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.14, shadowRadius: 6, elevation: 4 }]}>
                
                <View style={{ marginBottom: 14, width: '100%' }}>
                  <View style={{ alignItems: 'center', backgroundColor: '#e65100', marginHorizontal: -12, paddingVertical: 9, marginBottom: 4 }}>
                    <Text style={{ fontSize: 13, color: '#ffffff', fontWeight: '900', textAlign: 'center', letterSpacing: 0.3 }}>📝 HÔM NAY CÓ SỰ KIỆN GÌ MỚI? BẠN HÃY NHẬP Ở ĐÂY</Text>
                  </View>

                </View>
               <View style={[styles.rowInput, { marginBottom: 10 }]}>
                  <TouchableOpacity style={[styles.dateButton, { borderColor: '#ffd3b6', backgroundColor: '#ffffff', minHeight: 42, justifyContent: 'center', paddingHorizontal: 6, paddingVertical: 6, zIndex: 10000 }]} onPress={() => setDatePickerVisibility(true)}>
                    {/* Chữ ngày luôn 1 dòng, tự thu nhỏ cho vừa ô khi máy để chữ lớn */}
                    <Text maxFontSizeMultiplier={1.3} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[styles.dateButtonText, { fontSize: 14 }]}>📅 {ngayHienThi}</Text>
                  </TouchableOpacity>

                  {!laSuKienBanHeo ? (
                    <View style={{ flex: 0.5, position: 'relative', zIndex: 9999 }}>
                      {/* 1. Ô NHẬP MÃ TAI GỐC ĐỨNG IM VỮNG CHẮC */}
                      <TextInput 
                        style={[styles.inputMaTai, { color: '#111111', backgroundColor: '#ffffff', borderColor: '#ffd3b6', height: 42, fontSize: 14, paddingVertical: 0, width: '100%' }]} 
                        placeholder="Mã Tai" 
                        placeholderTextColor="#777777" 
                        value={maTai} 
                        autoCapitalize="characters" 
                        onChangeText={(txt) => { 
                          setMaTai(txt); 
                          const txtChuan = txt.trim().toUpperCase(); 
                          if (txtChuan.length > 0 && Array.isArray(danhSachMaTai)) { 
                            const mangLoc = danhSachMaTai.filter(heo => heo && heo.maTai && heo.maTai.toString().toUpperCase().includes(txtChuan) && (!heo.trangThaiCotH || heo.trangThaiCotH.toString().trim().normalize("NFC") !== "Thải")).slice(0, 15); 
                            setGoiYMaTaiLoc(mangLoc); 
                          } else { 
                            setGoiYMaTaiLoc([]); 
                          } 
                        }} 
                      />

                      {/* 2. KHAY GỢI Ý: Ghim chuẩn lề dưới ô nhập 45px, ép nổi cao nhất để vuốt cuộn mượt mà */}
                      {Array.isArray(goiYMaTaiLoc) && goiYMaTaiLoc.length > 0 && (
                        <View style={{ 
                          position: 'absolute', 
                          top: 45, 
                          left: 0, 
                          right: 0, 
                          backgroundColor: '#ffffff', 
                          borderRadius: 8, 
                          borderWidth: 1.5, 
                          borderColor: '#ffd3b6', 
                          shadowColor: '#000', 
                          shadowOffset: { width: 0, height: 4 }, 
                          shadowOpacity: 0.18, 
                          shadowRadius: 4, 
                          elevation: 9999, 
                          zIndex: 999999, 
                          maxHeight: 180, 
                          overflow: 'hidden' 
                        }}>
                          <ScrollView keyboardShouldPersistTaps="always" showsVerticalScrollIndicator={true} nestedScrollEnabled={true}>
                            {goiYMaTaiLoc.map((heo, index) => (
                              <TouchableOpacity 
                                key={`suggest_nai_clean_${index}`} 
                                activeOpacity={0.6} 
                                style={{ paddingVertical: 11, paddingHorizontal: 12, borderBottomWidth: index < goiYMaTaiLoc.length - 1 ? 0.5 : 0, borderBottomColor: '#ffe5d4', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#ffffff' }} 
                                onPress={() => { setMaTai(heo.maTai.toString().toUpperCase()); setGoiYMaTaiLoc([]); }}
                              >
                                <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#e65100' }}>🐖 {heo.maTai}</Text>
                                <Text style={{ fontSize: 11, color: '#666666', fontStyle: 'italic' }}>{heo.giong || "Nái Nhà"}</Text>
                              </TouchableOpacity>
                            ))}
                          </ScrollView>
                        </View>
                      )}

                      {/* NÚT BẤM PHỤ TRỢ: Chạm ra ngoài để đóng nhanh khay */}
                      {Array.isArray(goiYMaTaiLoc) && goiYMaTaiLoc.length > 0 && (
                        <TouchableOpacity style={{ position: 'absolute', top: -1000, left: -1000, right: -1000, bottom: -1000, backgroundColor: 'transparent', zIndex: 9998 }} activeOpacity={1} onPress={() => setGoiYMaTaiLoc([])} />
                      )}

                      {/* 3. NÚT THÊM NHANH HOẶC BÁO TRÙNG THẢI LOẠI */}
                      {(() => {
                        const maTaiChuan = maTai.trim().toUpperCase();
                        if (maTaiChuan.length === 0 || laSuKienBanHeo || goiYMaTaiLoc.length > 0) return null;
                        const heoTimDuoc = Array.isArray(danhSachMaTai) && danhSachMaTai.find(heo => heo && heo.maTai && heo.maTai.toString().toUpperCase().trim() === maTaiChuan);
                        const trangThaiHeo = heoTimDuoc && heoTimDuoc.trangThaiCotH ? heoTimDuoc.trangThaiCotH.toString().trim().normalize("NFC") : "";
                        if (heoTimDuoc && trangThaiHeo === "Thải") {
                          return <View style={{ backgroundColor: '#fff3cd', paddingVertical: 6, paddingHorizontal: 10, borderRadius: 8, marginTop: 6, borderWidth: 0.5, borderColor: '#ffeeba', alignItems: 'center' }}><Text style={{ color: '#856404', fontWeight: '600', fontSize: 11 }}>⚠️ Mã tai này trùng với heo đã thải!</Text></View>;
                        }
                        if (!heoTimDuoc) {
                          return <TouchableOpacity activeOpacity={0.7} style={{ backgroundColor: '#fff0e6', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 20, marginTop: 6, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#ffd3b6', flexDirection: 'row', gap: 4 }} onPress={() => setIsQuickAddModalVisible(true)}><Text style={{ fontSize: 13 }}>➕</Text><Text style={{ color: '#e65100', fontWeight: 'bold', fontSize: 12 }}>Mã tai mới! Bấm để thêm vào sổ gốc</Text></TouchableOpacity>;
                        }
                        return null;
                      })()}
                    </View>
                  ) : (
                    <View style={{ flex: 0.5 }} />
                  )}
                </View>

                {/* 🐣 Ngày dự đẻ: chỉ hiện khi chọn sự kiện Phối, ngay dưới ô lịch */}
                  {String(suKien || "").normalize("NFC") === "Phối" && ngayHienThi && ngayHienThi.toString().trim() !== "" && (
                    <View style={{ backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#ffffff', borderLeftWidth: 4, borderLeftColor: '#28a745', borderRadius: 6, paddingVertical: 6, paddingHorizontal: 10, marginTop: 0, marginBottom: 10, width: '100%' }}>
                      {(() => {
                        let chuoiTuanPhoiHienThi = "";
                        try {
                          const chuoiNgayForm = ngayHienThi ? ngayHienThi.toString().trim() : "";
                          let d = 0, m = 0, y = 0;
                          if (chuoiNgayForm.includes('/')) {
                            const mangCat = chuoiNgayForm.split('/');
                            if (mangCat.length === 3) { d = parseInt(mangCat[0], 10); m = parseInt(mangCat[1], 10); y = parseInt(mangCat[2], 10); }
                          } else if (chuoiNgayForm.includes('-')) {
                            const mangCat = chuoiNgayForm.substring(0, 10).split('-');
                            if (mangCat.length === 3) { y = parseInt(mangCat[0], 10); m = parseInt(mangCat[1], 10); d = parseInt(mangCat[2], 10); }
                          }
                          if (d > 0 && m > 0 && y > 0) {
                            const dateChonObj = new Date(y, m - 1, d);
                            const ngayThuNamCuaTuan = new Date(dateChonObj.valueOf());
                            const thuHienTai = dateChonObj.getDay();
                            const thuChuanHienTai = thuHienTai === 0 ? 7 : thuHienTai;
                            ngayThuNamCuaTuan.setDate(ngayThuNamCuaTuan.getDate() + 4 - thuChuanHienTai);
                            const ngayDauNamObj = new Date(ngayThuNamCuaTuan.getFullYear(), 0, 1);
                            const khoangCachMs = ngayThuNamCuaTuan.getTime() - ngayDauNamObj.getTime();
                            const soNgayTroiQua = Math.floor(khoangCachMs / 86400000);
                            const soTuanLich = Math.ceil((soNgayTroiQua + 1) / 7);
                            if (soTuanLich > 0 && soTuanLich <= 54) chuoiTuanPhoiHienThi = `${soTuanLich}`;
                          }
                        } catch (err) { chuoiTuanPhoiHienThi = ""; }

                        return (
                          <Text style={{ fontSize: 12, color: '#155724', fontWeight: '700', lineHeight: 17 }}>
                            🐣 Ngày dự đẻ:{" "}
                            <Text style={{ color: '#d35400', fontWeight: '900' }}>
                              {tinhNgayDuKienDe(ngayHienThi)}
                              {chuoiTuanPhoiHienThi !== "" ? ` • (Tuần Phối: ${chuoiTuanPhoiHienThi})` : ""}
                            </Text>
                          </Text>
                        );
                      })()}
                    </View>
                  )}
                <DateTimePickerModal maximumDate={new Date()} /* 🚫 không cho chọn ngày tương lai */ isVisible={isDatePickerVisible} date={new Date(Math.min(((typeof parseToDateObject === 'function' && parseToDateObject(ngayHienThi)) || new Date()).getTime(), Date.now()))} mode="date" display="inline" locale="vi" onConfirm={(d) => { setNgayHienThi(formatVNDate(d)); setDatePickerVisibility(false); }} onCancel={() => setDatePickerVisibility(false)} confirmTextConfirm="Xác nhận" cancelText="Hủy" />
                
                <View style={{ marginBottom: 10, borderWidth: 1.2, borderColor: '#ffd3b6', borderRadius: 8, backgroundColor: '#ffffff', justifyContent: 'center', minHeight: 44 }}>
                  <View style={{ width: '100%' }}>
                    <TouchableOpacity activeOpacity={0.8} onPress={() => { if (typeof isOpenSuKien === 'undefined') { setSuKien(suKien === "OPEN_MENU" ? "" : "OPEN_MENU"); } else { setIsOpenSuKien(!isOpenSuKien); } }} style={{ height: 42, width: '100%', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 12, backgroundColor: '#ffffff', borderWidth: 0 }}><Text style={{ color: (suKien && suKien !== "OPEN_MENU") ? '#111111' : '#888888', fontSize: 14, fontWeight: suKien ? '700' : '400' }}>{(suKien && suKien !== "OPEN_MENU") ? suKien : "--- Cham chon Su Kien ---"}</Text><Text style={{ fontSize: 12, color: '#111111' }}>{(isOpenSuKien || suKien === "OPEN_MENU") ? "▲" : "▼"}</Text></TouchableOpacity>
                    {(isOpenSuKien || suKien === "OPEN_MENU") && (
                      <View style={{ width: '100%', backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#ffd3b6', borderRadius: 8, paddingVertical: 2, marginTop: 4 }}>
                        {Array.isArray(danhSachSuKien) && danhSachSuKien.map((itemText, index) => {
                          const laDongDangChon = suKien === itemText;
                          return <TouchableOpacity key={`custom_sk_pure_${index}`} activeOpacity={0.7} onPress={() => { setSuKien(itemText); if (typeof setSoHeo === 'function') setSoHeo(''); if (typeof setIsOpenSuKien === 'function') setIsOpenSuKien(false); }} style={{ paddingVertical: 11, paddingHorizontal: 14, backgroundColor: laDongDangChon ? '#fffaf5' : '#ffffff', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: index < danhSachSuKien.length - 1 ? 0.5 : 0, borderBottomColor: '#f8f9fa' }}><Text style={{ fontSize: 14, color: laDongDangChon ? '#e65100' : '#111111', fontWeight: laDongDangChon ? '900' : '500' }}>{itemText}</Text>{laDongDangChon && <Text style={{ fontSize: 12, color: '#e65100' }}>✓</Text>}</TouchableOpacity>;
                        })}
                      </View>
                    )}
                  </View>
                </View>
                {suKien === "Đẻ" && (
                  <View style={{ backgroundColor: '#ffffff', padding: 10, borderRadius: 8, borderWidth: 1, borderColor: '#ffd3b6', marginBottom: 10 }}>
                    <View style={{ marginBottom: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                      <Text style={{ fontSize: 13, fontWeight: '600', color: '#28a745', flex: 1 }}>Tổng số heo sơ sinh (con):</Text>
                      <TextInput style={[styles.inputStandard, { marginBottom: 0, paddingVertical: 6, height: 38, fontSize: 15, fontWeight: 'bold', color: '#111111', backgroundColor: '#ffffff', borderColor: '#ffd3b6', flex: 1, textAlign: 'center' }]} value={soHeo} onChangeText={setSoHeo} placeholder="Số con..." keyboardType="numeric" placeholderTextColor="#888888"/>
                    </View>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                      <View style={{ flex: 0.48 }}>
                        <TextInput style={[styles.inputStandard, { marginBottom: 0, height: 38, paddingVertical: 0, paddingHorizontal: 8, fontSize: 13, textAlign: 'center', color: '#111111', backgroundColor: '#ffffff', borderColor: '#ffd3b6' }]} placeholder="Khô thai" keyboardType="numeric" placeholderTextColor="#777777" value={khoThai} onChangeText={setKhoThai} />
                      </View>
                      <View style={{ flex: 0.48 }}>
                        <TextInput style={[styles.inputStandard, { marginBottom: 0, height: 38, paddingVertical: 0, paddingHorizontal: 8, fontSize: 13, textAlign: 'center', color: '#111111', backgroundColor: '#ffffff', borderColor: '#ffd3b6' }]} placeholder="Còi cọc" keyboardType="numeric" placeholderTextColor="#777777" value={coiCoc} onChangeText={setCoiCoc} />
                      </View>
                    </View>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <View style={{ flex: 0.48 }}>
                        <TextInput style={[styles.inputStandard, { marginBottom: 0, height: 38, paddingVertical: 0, paddingHorizontal: 8, fontSize: 13, textAlign: 'center', color: '#111111', backgroundColor: '#ffffff', borderColor: '#ffd3b6' }]} placeholder="Chết ngộp" keyboardType="numeric" placeholderTextColor="#777777" value={chetNgop} onChangeText={setChetNgop} />
                      </View>
                      <View style={{ flex: 0.48 }}>
                        <TextInput style={[styles.inputStandard, { marginBottom: 0, height: 38, paddingVertical: 0, paddingHorizontal: 8, fontSize: 13, textAlign: 'center', color: '#111111', backgroundColor: '#ffffff', borderColor: '#28a745', borderWidth: 1.5 }]} placeholder="Chọn nuôi *" keyboardType="numeric" placeholderTextColor="#777777" value={chonNuoi} onChangeText={setChonNuoi} />
                      </View>
                    </View>
                  </View>
                )}

                {canNhapSoHeo && suKien !== "Đẻ" && (
                  <TextInput style={[styles.inputStandard, { color: '#111111', backgroundColor: '#ffffff', borderColor: '#ffd3b6', marginBottom: 10, height: 42, fontSize: 14, paddingVertical: 0 }]} value={soHeo} onChangeText={setSoHeo} placeholder={`Nhập Số Heo ${suKien.toLowerCase()} (con)`} keyboardType="numeric" placeholderTextColor="#888888"/>
                )}
                
                <TextInput style={[styles.inputStandard, { color: '#111111', backgroundColor: '#ffffff', borderColor: '#ffd3b6', marginBottom: 10, height: 42, fontSize: 14, paddingVertical: 0 }]} placeholder="Nhập Ghi chú (nếu có)" placeholderTextColor="#888888" value={ghiChu} onChangeText={setGhiChu} />
                {duocThem() && typeof setAnhNhapLieu === 'function' ? <View style={{ marginTop: -4, marginBottom: 8 }}>
                  {suKien === 'Hình Ảnh' ? <Text style={{ fontSize: 11.5, color: '#0b6e99', marginBottom: 2 }}>📷 Chỉ lưu ảnh của nái vào nhật ký, không đổi trạng thái nái.</Text> : null}
                  <KhungChupAnh anh={anhNhapLieu} setAnh={setAnhNhapLieu} mau="#e65100" />
                </View> : null}
                {duocThem() ? ( /* 🔐 Công nhân không thấy nút thêm */
                <TouchableOpacity onPress={handleSaveNew} activeOpacity={0.5} style={{ backgroundColor: '#e65100', paddingVertical: 11, borderRadius: 8, alignItems: 'center', marginTop: 4 }}><Text style={{ color: '#ffffff', fontWeight: '900', fontSize: 14.5 }}>＋ Thêm Mới Nhật Ký</Text></TouchableOpacity>
                ) : <NhanChiXem style={{ marginTop: 4, marginBottom: 0 }} />}

              </View>
              {/* ===== HẾT KHUNG THÊM MỚI · BÊN DƯỚI LÀ PHẦN TRA CỨU (tách riêng, nền xám nhẹ) ===== */}
   <View style={{ marginTop: 18, marginHorizontal: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#e9ecef' }}>
 
  <Text style={{ fontSize: 12.5, color: '#666666', fontWeight: 'bold', marginBottom: 6, marginLeft: 2 }}>
    🔍 TRA CỨU LỊCH SỬ NÁI TRONG SỔ:
  </Text>
  <TextInput 
    style={[styles.inputStandard, { marginBottom: 0, borderRadius: 20, paddingHorizontal: 15, height: 42, backgroundColor: '#f2f2f2', borderWidth: 0, color: '#111111', fontSize: 14 }]} 
    placeholder="Nhập Mã Tai để xem lịch sử riêng..." 
    placeholderTextColor="#888888" 
    value={searchTxtTab1} 
    onChangeText={setSearchTxtTab1} 
    autoCapitalize="characters" 
  />
</View>

                <View style={{ paddingHorizontal: 15, marginTop: 8, marginBottom: 5 }}>
 <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingRight: 10 }}>
  
  {/* 🌟 VỊ TRÍ ĐỘT PHÁ: NẾU CÓ CHỌN NGÀY, ÉP NÚT XOÁ LỌC NHẢY VỌT LÊN ĐẦU HÀNG LẬP TỨC */}
  {!!filterNgayTab1 && (
    <TouchableOpacity 
      onPress={() => { setFilterSuKienTab1('ALL'); setFilterNgayTab1(''); }}
      style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 15, backgroundColor: '#fff0f0', borderWidth: 1, borderColor: '#fbc48c', flexDirection: 'row', alignItems: 'center', gap: 3 }}
    >
      <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#dc3545' }}>✕ Xoá Lọc Ngày</Text>
    </TouchableOpacity>
  )}

  {/* 2. NÚT CHỌN LỌC NGÀY CHÍNH */}
  <TouchableOpacity 
    onPress={() => setFilterDatePickerVisible(true)}
    style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 15, backgroundColor: filterNgayTab1 ? '#28a745' : '#f2f2f2', flexDirection: 'row', alignItems: 'center', gap: 3 }}
  >
    <Text style={{ fontSize: 12, fontWeight: 'bold', color: filterNgayTab1 ? '#ffffff' : '#666666' }}>
      {filterNgayTab1 ? `📅 ${filterNgayTab1}` : "📅 Chọn Lọc Ngày"}
    </Text>
  </TouchableOpacity>

  {/* 3. NÚT TẤT CẢ */}
  {(() => {
    const laNutAllDangBat = !filterSuKienTab1 || filterSuKienTab1 === 'ALL';
    const soCaAll = Array.isArray(danhSachLichSu) 
      ? danhSachLichSu.filter(i => i && i.actionType !== "delete" && i.suKien !== "Nhập Đàn" && i.suKien !== "Hao Hụt" && i.suKien !== "Bán").length
      : 0;

    return (
      <TouchableOpacity 
        activeOpacity={0.7}
        onPress={() => setFilterSuKienTab1('ALL')}
        style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 15, backgroundColor: laNutAllDangBat ? '#e65100' : '#f2f2f2' }}
      >
        <Text style={{ fontSize: 12, fontWeight: 'bold', color: laNutAllDangBat ? '#ffffff' : '#666666' }}>
          Tất cả ({soCaAll})
        </Text>
      </TouchableOpacity>
    );
  })()}

  {/* 4. CÁC NÚT SỰ KIỆN PHỐI/LỐC/ĐẺ TỰ ĐỘNG */}
  {Array.isArray(danhSachSuKien) && danhSachSuKien.map((skTen, skIdx) => {
    const skTenChuan = (skTen || "").toString().trim();
    const laNutNàyDangBat = filterSuKienTab1 === skTenChuan && filterSuKienTab1 !== 'ALL';

    const soCaDocDuoc = Array.isArray(danhSachLichSu) 
      ? danhSachLichSu.filter(i => i && i.actionType !== "delete" && (i.suKien || "").toString().trim() === skTenChuan).length
      : 0;

    return (
      <TouchableOpacity 
        key={`filter_sk_btn_optimized_${skIdx}`}
        activeOpacity={0.7}
        onPress={() => setFilterSuKienTab1(skTenChuan)}
        style={{ 
          paddingHorizontal: 12, 
          paddingVertical: 6, 
          borderRadius: 15, 
          backgroundColor: laNutNàyDangBat ? '#e65100' : '#f2f2f2' 
        }}
      >
        <Text style={{ fontSize: 12, fontWeight: 'bold', color: laNutNàyDangBat ? '#ffffff' : '#666666' }}>
          {skTenChuan} ({soCaDocDuoc})
        </Text>
      </TouchableOpacity>
    );
  })}

  {/* 5. NÚT XOÁ LỌC SỰ KIỆN PHỤ TRỢ (Chỉ hiện ở cuối nếu khách lọc sự kiện độc lập mà không lọc ngày) */}
  {(!filterNgayTab1 && filterSuKienTab1 && filterSuKienTab1 !== 'ALL') && (
    <TouchableOpacity 
      onPress={() => { setFilterSuKienTab1('ALL'); setFilterNgayTab1(''); }}
      style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 15, backgroundColor: '#fff0f0', borderWidth: 0.5, borderColor: '#fbc48c' }}
    >
      <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#dc3545' }}>✕ Xoá Lọc SK</Text>
    </TouchableOpacity>
  )}
</ScrollView>

  {/* POP-UP CHỌN NGÀY RIÊNG CHO BỘ LỌC TAB 1 */}
   <DateTimePickerModal 
    isVisible={typeof isFilterDatePickerVisible !== 'undefined' ? isFilterDatePickerVisible : false} 
    date={(typeof parseToDateObject === 'function' && filterNgayTab1 && parseToDateObject(filterNgayTab1)) || new Date()}
    mode="date" 
    display="inline" // 🌟 ÉP PHẲNG BẢNG LỊCH CHỐNG CUỘN XOAY TRÒN
    locale="vi" 
    onConfirm={(d) => { setFilterNgayTab1(formatVNDate(d)); setFilterDatePickerVisible(false); }} 
    onCancel={() => setFilterDatePickerVisible(false)} 
    confirmTextConfirm="Xác nhận" 
    cancelText="Hủy" 
  />
</View>

             
              <View style={{ flexDirection: 'row', gap: 6, marginTop: 12, marginBottom: 4, width: '100%', paddingHorizontal: 4 }}>
                <TouchableOpacity 
                  activeOpacity={0.7} 
                  onPress={() => setSortMode('thu_tu_nhap')}
                  style={{ 
                    flex: 1, 
                    paddingVertical: 9, 
                    borderRadius: 20, 
                    alignItems: 'center', 
                    justifyContent: 'center',
                    backgroundColor: sortMode === 'thu_tu_nhap' ? '#e65100' : '#ffffff', 
                    borderWidth: 1, 
                    borderColor: sortMode === 'thu_tu_nhap' ? '#e65100' : '#ffd3b6' 
                  }}
                >
                  <Text style={{ fontSize: 11, fontWeight: 'bold', color: sortMode === 'thu_tu_nhap' ? '#ffffff' : '#e65100' }} numberOfLines={1} adjustsFontSizeToFit>
                    Theo Thứ Tự Nhập
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity 
                  activeOpacity={0.7} 
                  onPress={() => setSortMode('ngay_thang')}
                  style={{ 
                    flex: 1, 
                    paddingVertical: 9, 
                    borderRadius: 20, 
                    alignItems: 'center', 
                    justifyContent: 'center',
                    backgroundColor: sortMode === 'ngay_thang' ? '#28a745' : '#ffffff', 
                    borderWidth: 1, 
                    borderColor: sortMode === 'ngay_thang' ? '#28a745' : '#ced4da' 
                  }}
                >
                  <Text style={{ fontSize: 11, fontWeight: 'bold', color: sortMode === 'ngay_thang' ? '#ffffff' : '#28a745' }} numberOfLines={1} adjustsFontSizeToFit>
                    Theo Ngày Tháng
                  </Text>
                </TouchableOpacity>
              </View>

            </View>
         
        }
        
        renderItem={({ item }) => 
          (item && ((item.suKien || "").toString().trim().toUpperCase() === "VẮC-XIN" || (item.suKien || "").toString().trim().toUpperCase() === "VACXIN")) ? null : (
            <View style={[
              styles.historyCard, 
              item.syncStatus === "waiting" && { backgroundColor: '#fef1d6', borderColor: '#fbc48c', opacity: 0.4 }
            ]}>
              <View style={{ flex: 1, paddingRight: 5 }}>
                
                <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', marginBottom: 6, rowGap: 4 }}>
                  <Text style={styles.cardHeader}>
                    📅 {(() => {
                      if (!item.ngay) return "---";
                      const str = item.ngay.toString().trim();
                      if (str.includes('/') && str.split('/').length === 3) return str.substring(0, 10);
                      const d = new Date(str);
                      if (isNaN(d.getTime())) return str.substring(0, 10);
                      return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
                    })()} | 
                  </Text>

                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Text style={[styles.cardBody, { marginTop: 0, marginRight: 4, fontSize: 13 }]}>Mã Tai: </Text>
                    {item.maTai === "BÁN HEO" ? (
                      <View style={{ backgroundColor: '#f1f2f6', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, borderWidth: 0.5, borderColor: '#ced4da' }}>
                        <Text style={{ color: '#4f5d73', fontWeight: 'bold', fontSize: 12 }}>BÁN HEO</Text>
                      </View>
                    ) : (
                      <TouchableOpacity 
                        activeOpacity={0.5}
                        style={{ backgroundColor: '#e7f1ff', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, borderWidth: 0.5, borderColor: '#b8daff', flexDirection: 'row', alignItems: 'center' }}
                        onPress={() => {
                          let thongTinDayDuCuaNai = { maTai: item.maTai }; 
                          if (Array.isArray(danhSachMaTai)) {
                            const naiTimDuoc = danhSachMaTai.find(heo => heo && heo.maTai && heo.maTai.toString().toUpperCase().trim() === item.maTai.toString().toUpperCase().trim());
                            if (naiTimDuoc) thongTinDayDuCuaNai = naiTimDuoc;
                          }
                          handleXemChiTietHeo(thongTinDayDuCuaNai);
                        }}
                      >
                        <Text style={{ color: '#007bff', fontWeight: 'bold', fontSize: 12 }}>{item.maTai} 🔎</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>

                <Text style={styles.cardBody}>
                  📝 {item.suKien} {item.soHeo !== "" ? `(${item.soHeo} con)` : ""}
                </Text>

                {item && item.suKien && item.suKien.toString().trim().toUpperCase().includes("PHỐI") && item.ngay && (
                  <View style={{ marginTop: 4, marginBottom: 2, backgroundColor: '#f4fbf7', paddingVertical: 4, paddingHorizontal: 8, borderRadius: 4, borderLeftWidth: 3, borderLeftColor: '#28a745', alignSelf: 'flex-start' }}>
                    <Text style={{ fontSize: 11, color: '#155724', fontWeight: 'bold', fontStyle: 'italic' }}>
                      ⏳ Dự kiến đẻ: {tinhNgayDuKienDe(item.ngay)}
                    </Text>
                  </View>
                )}

                {item.suKien === "Đẻ" && !!(item.khoThai || item.coiCoc || item.chetNgop || item.chonNuoi) && (
                  <View style={{ marginTop: 4 }}>
                    <Text style={{ fontSize: 12, color: '#666666', lineHeight: 18 }}>
                      Khô: {String(item.khoThai || 0)} | Còi: {String(item.coiCoc || 0)} | Ngộp: {String(item.chetNgop || 0)}
                    </Text>
                    <Text style={{ fontSize: 13, color: '#111111', fontWeight: 'bold', marginTop: 2, lineHeight: 18 }}>
                      Chọn Nuôi: <Text style={{ color: '#28a745', fontWeight: 'bold' }}>{String(item.chonNuoi || 0)} con</Text>
                    </Text>
                  </View>
                )}

                {!!item.ghiChu && <Text style={{ fontSize: 12, color: '#e65100', fontStyle: 'italic', marginTop: 2 }}>📌 Ghi chú: {String(item.ghiChu)}</Text>}
                <HangAnh anh={item.anh} co={38} />
                <NhanNguoiNhap item={item} />
              </View>

            <View style={styles.cardActions}>{duocSuaXoa(item) && (<>
                <TouchableOpacity onPress={() => handleEditClick(item)} style={styles.editBtn}>
                  <Text style={styles.btnText}>Sửa</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  onPress={() => {
                    Alert.alert("Xác nhận", "Xóa dòng nhật ký khỏi sổ?", [
                      { text: "Hủy" },
                      { 
                        text: "Xóa", 
                        // 🎯 ĐÃ VÁ: Gọi trực tiếp hàm xử lý Firestore, xóa mất tích khỏi màn hình trong 0.01 giây!
                        onPress: () => handleXoaNhatKyChuDong(item) 
                      }
                    ]);
                  }}
                  style={styles.deleteBtn}
                >
                  <Text style={styles.btnText}>Xóa</Text>
                </TouchableOpacity>
</>)}
              </View>
            </View>
          )
        }
      />
    </View>
  );
};

export default DataEntryTab;