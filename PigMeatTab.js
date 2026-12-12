import React, { useState, useRef } from 'react';
import { View, TouchableOpacity, ScrollView, Modal, Alert, Animated, Easing, KeyboardAvoidingView, Platform } from 'react-native';
import { Text } from './ChuCoDinh';
import { useChieuCaoBanPhim } from './BanPhim'; // ⌨️ // 🔠 Text / TextInput có chỉnh cỡ chữ theo Cài đặt
import { layNoiCoHeoTheoTuan, ModalThaoTacHeo, OTuanChoXep, layDanhSachKhu } from './ChoXepChuong';
import { tuoiDongChuong } from './SoHeoThit'; // 📍 heo của 1 tuần tuổi đang nằm ở đâu
import FarmMapSubTab from './FarmMapSubTab';
import ChonTuanGiaiDoan from './ChonTuanGiaiDoan';
import { MaterialCommunityIcons } from '@expo/vector-icons'; // icon giống các nút trong ô chuồng // 🐷 chọn tuần theo giai đoạn (Bán / Hao hụt nhanh)
import { duocSuaXoa, duocThem, NhanChiXem, NhanNguoiNhap, laChuTrai } from './nguoiNhap'; // 🔐 quyền + ✍️ người tạo

const NoiDungHeoThit = ({ currentTab, styles, formatVNDate, dataHeoThit, danhSachLichSu, lichSuHeoThit, lichSuHeo, historyData, dataLichSu, openGiaiDoan, setOpenGiaiDoan, handleMoModalHeoThit, handleMoSuaHeoThit, handleXoaXoaNhatKyChuDong, handleXoaNhatKyChuDong,danhSachChuongThit, 
  setDanhSachChuongThit, 
  WEB_APP_URL, 
  userEmail, 
  setDongBoStatus,
  cauHinhVacXinLoc, nutCapNhat }) => {
  const banPhim = useChieuCaoBanPhim(); // ⌨️ chừa chỗ bàn phím cho cửa sổ Bán / Hao hụt nhanh
  const [tuanChon, setTuanChon] = useState(null); // { tuoi, tong } ô tuần đang chạm: xem heo tuần đó nằm ở đâu
  // 🎞 Hiệu ứng cửa sổ tuần: nền mờ dần + khung nổi nhẹ lên (phóng 0.94 -> 1). Lúc đóng giữ nguyên nội dung tới khi mờ hẳn, không bị nháy khung trống.
  const [hienTuan, setHienTuan] = useState(false);
  const animTuan = useRef(new Animated.Value(0)).current;
  const moTuan = (v) => { animTuan.setValue(0); setTuanChon(v); setHienTuan(true); };
  const chayMoTuan = () => Animated.timing(animTuan, { toValue: 1, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  const dongTuan = (nhanh) => {
    if (nhanh) { setHienTuan(false); setTuanChon(null); return; }
    Animated.timing(animTuan, { toValue: 0, duration: 150, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(() => { setHienTuan(false); setTuanChon(null); });
  };
  const [yeuCauMoChuong, setYeuCauMoChuong] = useState(null); // { tenKhu, tenChuong, lan } nhờ sơ đồ mở 1 ô chuồng
  const [tabCon, setTabCon] = useState('DAN'); // 'DAN' = Đàn heo · 'NANG_SUAT' = Cám & năng suất
  const [moLichSuCu, setMoLichSuCu] = useState(false); // 📜 Lịch sử bản cũ: thu gọn mặc định
  const [thaoTacNhanh, setThaoTacNhanh] = useState(null); // ⚡ 'NHAP_HEO' | 'BAN_HEO' | 'HAO_HUT' — 3 nút nhập nhanh
  const [tuanNhanh, setTuanNhanh] = useState(null);       // tuần tuổi đã chọn khi Bán / Hao hụt nhanh

  // 🧠 BỘ NÃO GOM MẢNG TOÀN CỤC: Đặt ở đỉnh file để nuôi sống khay hiển thị Nhật ký
  const mangLichSuGocRealTime = Array.isArray(danhSachLichSu) ? danhSachLichSu : 
                                (Array.isArray(lichSuHeoThit) ? lichSuHeoThit : 
                                (Array.isArray(lichSuHeo) ? lichSuHeo : 
                                (Array.isArray(historyData) ? historyData : 
                                (Array.isArray(dataLichSu) ? dataLichSu : []))));

  // ========================================================
  // 🐷 TAB HEO THỊT — 1 MÀN HÌNH DUY NHẤT
  // 1. Dòng tổng: heo ở đâu (theo mẹ / chờ xếp / trong chuồng)
  // 2. Số heo theo tuần tuổi: CHỈ XEM (chạm 1 tuần để biết heo nằm ở ô nào)
  // 3. Ô chuồng: nơi DUY NHẤT để Nhập / Bán / Hao hụt / Luân chuyển (Chờ xếp chuồng là ô đầu tiên)
  // 4. Nhật ký + lịch sử bản cũ: thu gọn ở cuối
  // ========================================================
  const laySo = (v) => { const n = Number(String(v ?? '').trim()); return isNaN(n) ? 0 : n; };
  const dsCho = dataHeoThit && Array.isArray(dataHeoThit.choXepTheoTuoi) ? dataHeoThit.choXepTheoTuoi : [];
  // ⚠️ Tuần nào Ô heo chưa sắp xếp chuồng đang âm (do sửa / xóa nhật ký sau khi heo đã xếp chuồng)
  const choXepAm = dataHeoThit && dataHeoThit.choXepTho ? Object.entries(dataHeoThit.choXepTho).filter(([, v]) => Number(v) < 0).map(([t, v]) => ({ tuan: Number(t), so: Number(v) })) : [];
  const nguon = (dataHeoThit && dataHeoThit.nguon) || { theoMe: 0, choXep: 0, daXep: 0 };
  const tongHeo = dataHeoThit ? laySo(dataHeoThit.tongHeoThitSauBuTruRealTime) : 0;
  const cacTuan = [];
  for (let t = 2; t <= 30; t++) cacTuan.push({ tuoi: t, so: dataHeoThit ? laySo(dataHeoThit[`${t} Tuần`]) : 0 });
  // Giai đoạn như bản cũ (tu..den = tuần tuổi); gd6, gd7 tô đỏ: heo lớn, sắp xuất chuồng
  const GIAI_DOAN = [
    { ma: 'gd1', ten: 'Theo Mẹ', phu: 'Chưa cai sữa' },
    { ma: 'gd2', ten: 'Cai Sữa', phu: '2 – 4 tuần', tu: 2, den: 4 },
    { ma: 'gd3', ten: '10 – 30 kg', phu: '5 – 9 tuần', tu: 5, den: 9 },
    { ma: 'gd4', ten: '30 – 60 kg', phu: '10 – 15 tuần', tu: 10, den: 15 },
    { ma: 'gd5', ten: '60 – 100 kg', phu: '16 – 20 tuần', tu: 16, den: 20 },
    { ma: 'gd6', ten: '100 – 130 kg', phu: '21 – 25 tuần', tu: 21, den: 25, do: true },
    { ma: 'gd7', ten: '130 kg – Xuất Chuồng', phu: '26 – 30 tuần trở lên', tu: 26, den: 30, do: true },
  ];

  const moChuong = (noi) => { dongTuan(true); setYeuCauMoChuong({ tenKhu: noi.laChoXep ? 'CHO_XEP' : noi.tenKhu, tenChuong: noi.laChoXep ? '' : noi.tenChuong, tuoi: noi.tuoiThat, lan: Date.now() }); };


  const chuongMoi = Array.isArray(danhSachChuongThit) ? danhSachChuongThit : [];
  // 📜 Nhập đàn / Bán / Hao hụt ghi theo cách cũ: hiện chung trong Nhật ký toàn bộ ô chuồng (vẫn tính vào báo cáo như trước)
  const lichSuBanCu = mangLichSuGocRealTime.filter((e) => e && e.actionType !== 'delete' && e.syncStatus !== 'delete' && ['BÁN', 'HAO HỤT', 'NHẬP ĐÀN'].includes(String(e.suKien || '').trim().toUpperCase()));
  const cacTabCon = [{ ma: 'DAN', ten: 'Đàn Heo' }, { ma: 'NANG_SUAT', ten: 'Cám & Năng Suất' }];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: '#ffffff' }}
      contentContainerStyle={{ padding: 12, paddingBottom: 200 }}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={true}
    >
      {/* 2 TAB CON: Đàn heo (xem + thao tác) · Cám & năng suất (tính toán, làm sau) */}
      <View style={{ flexDirection: 'row', backgroundColor: '#f1f3f5', padding: 4, borderRadius: 10, marginBottom: 12, gap: 4 }}>
        {cacTabCon.map((t) => {
          const chon = tabCon === t.ma;
          return (
            <TouchableOpacity key={t.ma} activeOpacity={0.7} onPress={() => setTabCon(t.ma)}
              style={{ flex: 1, paddingVertical: 9, borderRadius: 8, alignItems: 'center', backgroundColor: chon ? '#ffffff' : 'transparent', elevation: chon ? 1 : 0, shadowColor: '#000', shadowOpacity: chon ? 0.08 : 0, shadowRadius: 2, shadowOffset: { width: 0, height: 1 } }}>
              <Text style={{ fontSize: cacTabCon.length > 2 ? 12 : 13, fontWeight: 'bold', color: chon ? '#e65100' : '#6c757d' }} numberOfLines={1}>{t.ten}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* ⚡ 3 NÚT NHẬP NHANH: vào là nhập được liền, không cần mở ô chuồng */}
      {tabCon === 'DAN' && dataHeoThit && duocThem() && (
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
          {/* Cùng tên, màu, icon với các nút trong ô chuồng / ô chưa xếp */}
          {[
            { ma: 'NHAP_HEO', ten: 'Nhập Heo', icon: 'plus-circle-outline', mau: '#007bff' },
            { ma: 'BAN_HEO', ten: 'Bán Heo', icon: 'cash-multiple', mau: '#28a745' },
            { ma: 'HAO_HUT', ten: 'Hao Hụt', icon: 'minus-circle-outline', mau: '#dc3545' },
          ].map((n) => (
            <TouchableOpacity key={n.ma} activeOpacity={0.7} onPress={() => { setTuanNhanh(null); setThaoTacNhanh(n.ma); }}
              style={{ flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: 'center', backgroundColor: '#ffffff', borderWidth: 1.5, borderColor: n.mau }}>
              <MaterialCommunityIcons name={n.icon} size={22} color={n.mau} />
              <Text style={{ fontSize: 12, fontWeight: 'bold', color: n.mau, marginTop: 2 }} numberOfLines={1} adjustsFontSizeToFit>{n.ten}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* Nhập đàn: mở thẳng form nhập */}
      {thaoTacNhanh === 'NHAP_HEO' && (
        <ModalThaoTacHeo visible hanhDong="NHAP_HEO" tuoiBanDau={null}
          choXepTheoTuoi={dsCho} danhSachKhu={layDanhSachKhu(chuongMoi)} danhSachChuongThit={chuongMoi}
          userEmail={userEmail} setDongBoStatus={setDongBoStatus}
          onDaGhi={(dong) => { if (dong && typeof setDanhSachChuongThit === 'function') setDanhSachChuongThit((prev) => [...(Array.isArray(prev) ? prev : []), dong]); }}
          onClose={() => setThaoTacNhanh(null)} />
      )}

      {/* Bán / Hao hụt: bước 1 chọn tuần tuổi, bước 2 chọn lấy heo ở đâu + số con (cùng 1 cửa sổ, không mở chồng) */}
      <Modal visible={thaoTacNhanh === 'BAN_HEO' || thaoTacNhanh === 'HAO_HUT'} transparent animationType="fade" onRequestClose={() => setThaoTacNhanh(null)}>
        {/* ⌨️ Neo phía trên, không canh giữa -> bật / tắt bàn phím không bị nhảy */}
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', paddingHorizontal: 16, paddingTop: Platform.OS === 'ios' ? 60 : 30, paddingBottom: 16 + banPhim }}>
          {tuanNhanh ? (
            <View style={{ flexShrink: 1 }}>
              <TouchableOpacity onPress={() => setTuanNhanh(null)} style={{ alignSelf: 'flex-start', backgroundColor: '#ffffff', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, marginBottom: 8 }}>
                <Text style={{ fontSize: 12.5, fontWeight: '800', color: '#495057' }}>‹ Chọn tuần khác</Text>
              </TouchableOpacity>
              <ModalThaoTacHeo nhung visible hanhDong={thaoTacNhanh} tuoiBanDau={tuanNhanh}
                choXepTheoTuoi={dsCho} danhSachKhu={layDanhSachKhu(chuongMoi)} danhSachChuongThit={chuongMoi}
                userEmail={userEmail} setDongBoStatus={setDongBoStatus}
                onDaGhi={(dong) => { if (dong && typeof setDanhSachChuongThit === 'function') setDanhSachChuongThit((prev) => [...(Array.isArray(prev) ? prev : []), dong]); }}
                onClose={() => { setThaoTacNhanh(null); setTuanNhanh(null); }} />
            </View>
          ) : (
            <View style={{ backgroundColor: '#ffffff', borderRadius: 14, padding: 16, flexShrink: 1 }}>
              <Text style={{ fontSize: 16, fontWeight: '900', color: thaoTacNhanh === 'BAN_HEO' ? '#28a745' : '#dc3545' }}>{thaoTacNhanh === 'BAN_HEO' ? 'Bán Heo' : 'Hao Hụt'}</Text>
              <Text style={{ fontSize: 12.5, color: '#6c757d', marginTop: 2, marginBottom: 10 }}>Chọn tuần tuổi của heo</Text>
              <ScrollView style={{ flexShrink: 1 }}>
                {cacTuan.some((x) => x.so > 0) ? (
                  <ChonTuanGiaiDoan chon={null} onChon={(t) => setTuanNhanh(t)} mau={thaoTacNhanh === 'BAN_HEO' ? '#28a745' : '#dc3545'}
                    soTheoTuan={Object.fromEntries(cacTuan.map((x) => [x.tuoi, x.so]))} />
                ) : <Text style={{ fontSize: 13, color: '#8a929a' }}>Chưa có heo trong báo cáo.</Text>}
              </ScrollView>
              <TouchableOpacity onPress={() => setThaoTacNhanh(null)} style={{ marginTop: 14, paddingVertical: 11, borderRadius: 8, backgroundColor: '#f1f3f5', alignItems: 'center' }}>
                <Text style={{ fontWeight: 'bold', color: '#495057' }}>Đóng</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </Modal>

      {tabCon === 'NANG_SUAT' ? (
        <View style={{ backgroundColor: '#f8f9fa', borderRadius: 12, padding: 16 }}>
          <Text style={{ fontSize: 15, fontWeight: '900', color: '#1a1f23', marginBottom: 6 }}>Cám & Năng Suất</Text>
          <Text style={{ fontSize: 12.5, color: '#495057', lineHeight: 19 }}>
            Phần này đang được xây dựng. Sắp tới sẽ có:{'\n'}
            • Lượng cám đã dùng theo ô chuồng và cả trại{'\n'}
            • Dự kiến cám cần dùng tuần / tháng tới{'\n'}
            • Hệ số chuyển hóa thức ăn (FCR), tăng trọng, tỷ lệ hao hụt
          </Text>
        </View>
      ) : !dataHeoThit ? (
        <Text style={styles.emptyText}>Trại này hiện chưa có dữ liệu heo thịt.</Text>
      ) : (
        <View style={{ width: '100%' }}>
          {/* 1. DÒNG TỔNG */}
          <View style={{ backgroundColor: '#f8f9fa', borderRadius: 12, padding: 12, marginBottom: 12 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <Text style={{ fontSize: 14, fontWeight: '900', color: '#1a1f23' }}>TỔNG SỐ HEO THỊT</Text>
              <Text style={{ fontSize: 22, fontWeight: '900', color: '#137333' }}>{tongHeo} con</Text>
            </View>
            <View style={{ flexDirection: 'row', marginTop: 8, gap: 6 }}>
              {[
                { ten: 'Theo mẹ', so: nguon.theoMe, mau: '#16a34a' },
                { ten: 'Chưa xếp chuồng', so: nguon.choXep, mau: '#b26a00' },
                { ten: 'Trong chuồng', so: nguon.daXep, mau: '#0056b3' },
              ].map((x) => (
                <View key={x.ten} style={{ flex: 1, alignItems: 'center', backgroundColor: '#ffffff', borderRadius: 8, paddingVertical: 6 }}>
                  <Text style={{ fontSize: 15, fontWeight: '900', color: x.mau }}>{x.so}</Text>
                  <Text style={{ fontSize: 10.5, color: '#6c757d' }} numberOfLines={1} adjustsFontSizeToFit>{x.ten}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* 2. SỐ HEO THEO GIAI ĐOẠN / TUẦN TUỔI — chỉ xem. Chạm 1 giai đoạn để bung các tuần, chạm 1 tuần để xem heo nằm ở ô nào */}
          <View style={{ marginBottom: 14, gap: 6 }}>
            {GIAI_DOAN.map((gd, gIdx) => {
              const cacT = gd.tu ? cacTuan.filter((x) => x.tuoi >= gd.tu && x.tuoi <= gd.den) : [];
              const tongGd = gd.ma === 'gd1' ? laySo(nguon.theoMe) : cacT.reduce((a, x) => a + x.so, 0);
              const mo = gd.tu && openGiaiDoan && openGiaiDoan[gd.ma];
              const mau = gd.do ? '#c82333' : '#137333';
              return (
                <View key={gd.ma} style={{ borderWidth: 1, borderColor: gd.do ? '#f5c6cb' : '#dee2e6', borderRadius: 10, overflow: 'hidden', backgroundColor: '#ffffff' }}>
                  <TouchableOpacity activeOpacity={gd.tu ? 0.6 : 1} disabled={!gd.tu}
                    onPress={() => setOpenGiaiDoan((prev) => ({ ...(prev || {}), [gd.ma]: !(prev && prev[gd.ma]) }))}
                    style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 12, backgroundColor: mo ? '#f8f9fa' : '#ffffff' }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#1a1f23' }}>Giai đoạn {gd.ten}</Text>
                      <Text style={{ fontSize: 10.5, color: '#8a929a' }}>{gd.phu}</Text>
                    </View>
                    <Text style={{ fontSize: 14.5, fontWeight: '900', color: tongGd > 0 ? mau : '#adb5bd' }}>{tongGd} con</Text>
                    <Text style={{ width: 22, textAlign: 'right', fontSize: 11, color: '#adb5bd' }}>{gd.tu ? (mo ? '▲' : '▼') : ''}</Text>
                  </TouchableOpacity>
                  {mo && (
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5, paddingHorizontal: 12, paddingBottom: 10, backgroundColor: '#f8f9fa' }}>
                      {cacT.map((x) => (
                        <TouchableOpacity key={`tuan_${x.tuoi}`} activeOpacity={0.6} onPress={() => moTuan({ tuoi: x.tuoi, tong: x.so })}
                          style={{ width: '18.5%', paddingVertical: 5, alignItems: 'center', borderRadius: 7, backgroundColor: '#ffffff', borderWidth: 1, borderColor: x.so > 0 ? (gd.do ? '#f5c6cb' : '#c8e6c9') : '#eef0f2' }}>
                          <Text style={{ fontSize: 12, fontWeight: '900', color: x.so > 0 ? mau : '#adb5bd' }}>{x.tuoi} Tuần</Text>
                          <Text style={{ fontSize: 10.5, color: x.so > 0 ? '#495057' : '#ced4da' }}>{x.so} con</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}
                </View>
              );
            })}
          </View>

          {/* 3. Ô CHUỒNG — nơi thao tác duy nhất */}
          <FarmMapSubTab
            choXepAm={choXepAm}
            danhSachChuongThit={chuongMoi}
            setDanhSachChuongThit={setDanhSachChuongThit}
            WEB_APP_URL={WEB_APP_URL}
            userEmail={userEmail}
            setDongBoStatus={setDongBoStatus}
            cauHinhVacXinLoc={cauHinhVacXinLoc}
            choXepTheoTuoi={dsCho}
            yeuCauMoChuong={yeuCauMoChuong}
            lichSuBanCu={lichSuBanCu}
            onSuaBanCu={handleMoSuaHeoThit}
            onXoaBanCu={typeof handleXoaNhatKyChuDong === 'function' ? handleXoaNhatKyChuDong : handleXoaXoaNhatKyChuDong}
          />

        </View>
      )}


      {/* 📍 CHẠM 1 TUẦN: heo tuần đó đang nằm ở đâu (chạm vào tên ô để mở ô đó) */}
      <Modal visible={hienTuan} transparent animationType="none" statusBarTranslucent onShow={chayMoTuan} onRequestClose={() => dongTuan()}>
        <Animated.View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.45)', opacity: animTuan }} />
        <TouchableOpacity activeOpacity={1} onPress={() => dongTuan()} style={{ flex: 1, justifyContent: 'center', padding: 22 }}>
          <Animated.View style={{ opacity: animTuan, transform: [{ scale: animTuan.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }, { translateY: animTuan.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }}>
          <TouchableOpacity activeOpacity={1} style={{ backgroundColor: '#ffffff', borderRadius: 14, padding: 16 }}>
            {tuanChon && (() => {
              const tongSong = (cacTuan.find((x) => x.tuoi === tuanChon.tuoi) || { so: tuanChon.tong }).so; // số mới nhất, không đứng ở lúc chạm
              const cacNoi = layNoiCoHeoTheoTuan(tuanChon.tuoi, dsCho, chuongMoi);
              const conLai = tongSong - cacNoi.reduce((a, x) => a + x.soCon, 0);
              return (
                <View>
                  <Text style={{ fontSize: 17, fontWeight: '900', color: '#1a1f23' }}>Heo {tuanChon.tuoi} tuần tuổi</Text>
                  <Text style={{ fontSize: 12.5, color: '#495057', marginTop: 2, marginBottom: 12 }}>Tổng: <Text style={{ fontWeight: '900' }}>{tongSong} con</Text></Text>
                  {cacNoi.length === 0 && conLai <= 0 && <Text style={{ fontSize: 12, color: '#8a929a', marginBottom: 6 }}>Không có heo tuần này.</Text>}
                  {cacNoi.map((x) => (
                    <TouchableOpacity key={x.khoa} activeOpacity={0.6} onPress={() => moChuong(x)}
                      style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: '#f1f3f5' }}>
                      <Text style={{ flex: 1, fontSize: 13.5, fontWeight: 'bold', color: x.laChoXep ? '#b26a00' : '#0056b3' }}>
                        {x.ten}{x.tuoiThat !== tuanChon.tuoi ? ` · ${x.tuoiThat} tuần` : ''}
                      </Text>
                      <Text style={{ fontSize: 13.5, fontWeight: '900', color: '#1a1f23', marginRight: 8 }}>{x.soCon} con</Text>
                      <Text style={{ fontSize: 14, color: '#adb5bd' }}>›</Text>
                    </TouchableOpacity>
                  ))}
                  {conLai > 0 && (
                    <View style={{ flexDirection: 'row', paddingVertical: 11 }}>
                      <Text style={{ flex: 1, fontSize: 13, color: '#6c757d' }}>Chưa nằm trong ô nào (số liệu bản cũ)</Text>
                      <Text style={{ fontSize: 13.5, fontWeight: '900', color: '#6c757d', marginRight: 16 }}>{conLai} con</Text>
                    </View>
                  )}
                  <Text style={{ fontSize: 10.5, color: '#8a929a', marginTop: 10 }}>Chạm vào tên ô để mở ô đó và Bán / Hao hụt / Luân chuyển.</Text>
                  <TouchableOpacity onPress={() => dongTuan()} style={{ marginTop: 12, paddingVertical: 10, borderRadius: 8, alignItems: 'center', backgroundColor: '#f1f3f5' }}>
                    <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#495057' }}>Đóng</Text>
                  </TouchableOpacity>
                </View>
              );
            })()}
          </TouchableOpacity>
          </Animated.View>
        </TouchableOpacity>
      </Modal>
    </ScrollView>
  );
};

// 🧩 Vỏ ngoài: chưa mở tab Heo thịt thì không dựng gì -> các hook bên trong luôn chạy đủ, đúng thứ tự
const PigMeatTab = (props) => (props.currentTab === 'heo_thit' ? <NoiDungHeoThit {...props} /> : null);

export default PigMeatTab;