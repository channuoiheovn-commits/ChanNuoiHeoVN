// ========================================================
// 📷 ẢNH CHỤP KÈM SỰ KIỆN (dùng chung cho mọi chỗ)
// - Thành viên (kỹ thuật / công nhân): CHỈ chụp trực tiếp bằng camera -> ảnh là bằng chứng chụp tại chỗ
// - Chủ trại: chụp HOẶC chọn từ thư viện (phiếu cân, hóa đơn, ảnh Zalo...). Mỗi ảnh ghi nguồn: 'chup' | 'thu_vien'
// - Không bắt buộc, mỗi sự kiện tối đa 3 ảnh
// - Nén còn ~150-300 KB rồi tải lên Firebase Storage: trai/{maTrai}/{loai}/{nămtháng}/{tên}.jpg
// - Trong sự kiện chỉ lưu: anh: [{ url, path, luc: 'HH:mm dd/MM/yyyy', nguoi: 'KT01' }]
// Cần cài: npx expo install expo-image-picker expo-image-manipulator
// ========================================================
import React, { useState } from 'react';
import { View, TouchableOpacity, Image, Modal, ScrollView, Alert, ActivityIndicator, Dimensions, Platform } from 'react-native';
import { Text } from './ChuCoDinh'; // 🔠 Text có chỉnh cỡ chữ theo Cài đặt
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { getApp } from 'firebase/app';
import { getStorage, ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { layNguoiVaTrai, laChuTrai } from './nguoiNhap';

export const TOI_DA_ANH = 3;
const CANH_DAI = 1280;   // cạnh dài nhất sau khi nén (px)
const CHAT_LUONG = 0.6;  // JPEG

const hai = (n) => String(n).padStart(2, '0');
const chuLuc = (ms) => { const d = new Date(ms); return `${hai(d.getHours())}:${hai(d.getMinutes())} ${hai(d.getDate())}/${hai(d.getMonth() + 1)}/${d.getFullYear()}`; };

// ---- Nén ảnh: dùng cách mới của expo-image-manipulator (SDK 52+), máy cũ thì dùng cách cũ
const nenAnh = async (uri, doiCo) => {
  const IM = ImageManipulator;
  if (IM.ImageManipulator && typeof IM.ImageManipulator.manipulate === 'function') {
    const ctx = IM.ImageManipulator.manipulate(uri);
    if (doiCo.length) ctx.resize(doiCo[0].resize);
    const hinh = await ctx.renderAsync();
    const kq = await hinh.saveAsync({ compress: CHAT_LUONG, format: IM.SaveFormat.JPEG });
    return kq.uri;
  }
  const kq = await IM.manipulateAsync(uri, doiCo, { compress: CHAT_LUONG, format: IM.SaveFormat.JPEG });
  return kq.uri;
};

// ---- Chụp 1 ảnh + nén. Trả về { uri, luc } hoặc null (khách hủy / không cho quyền camera)
export const chupMotAnh = async () => {
  const quyen = await ImagePicker.requestCameraPermissionsAsync();
  if (!quyen.granted) {
    Alert.alert('Chưa cho phép camera', 'Hãy mở Cài đặt của điện thoại, cho PigVN dùng Camera để chụp ảnh kèm sự kiện.');
    return null;
  }
  const kq = await ImagePicker.launchCameraAsync({ quality: 0.8, allowsEditing: false, exif: false });
  if (!kq || kq.canceled || !kq.assets || !kq.assets[0]) return null;
  const a = kq.assets[0];
  const ngang = (a.width || 0) >= (a.height || 0);
  const doiCo = (a.width || 0) > CANH_DAI || (a.height || 0) > CANH_DAI ? [{ resize: ngang ? { width: CANH_DAI } : { height: CANH_DAI } }] : [];
  return { uri: await nenAnh(a.uri, doiCo), luc: Date.now(), nguon: 'chup' };
};

// ---- Chủ trại: chọn ảnh có sẵn trong thư viện (chọn nhiều, tối đa toiDa ảnh). Trả về mảng [{ uri, luc, nguon }]
export const chonTuThuVien = async (toiDa) => {
  const kq = await ImagePicker.launchImageLibraryAsync({
    allowsMultipleSelection: toiDa > 1, selectionLimit: Math.max(1, toiDa), quality: 0.8, exif: false,
  });
  if (!kq || kq.canceled || !Array.isArray(kq.assets)) return [];
  const ds = [];
  for (const a of kq.assets.slice(0, Math.max(1, toiDa))) {
    const ngang = (a.width || 0) >= (a.height || 0);
    const doiCo = (a.width || 0) > CANH_DAI || (a.height || 0) > CANH_DAI ? [{ resize: ngang ? { width: CANH_DAI } : { height: CANH_DAI } }] : [];
    ds.push({ uri: await nenAnh(a.uri, doiCo), luc: Date.now(), nguon: 'thu_vien' });
  }
  return ds;
};

// Đọc file ảnh trên máy thành Blob (cách ổn định nhất trên React Native)
const layBlob = (uri) => new Promise((xong, loi) => {
  const xhr = new XMLHttpRequest();
  xhr.onload = () => xong(xhr.response);
  xhr.onerror = () => loi(new Error('khong_doc_duoc_anh'));
  xhr.responseType = 'blob';
  xhr.open('GET', uri, true);
  xhr.send(null);
});

// ---- Tải các ảnh vừa chụp lên Storage. loai: 'hao_heo_thit' | 'hao_heo_con' | 'nhat_ky_nai' | 'so_tay'
// Trả về mảng ảnh để lưu vào sự kiện. Lỗi -> ném ra (nơi gọi tự quyết lưu không kèm ảnh)
export const taiAnhLen = async (dsCho, loai) => {
  if (!Array.isArray(dsCho) || !dsCho.length) return [];
  const { maTrai, ma } = layNguoiVaTrai();
  if (!maTrai) throw new Error('chua_co_ma_trai');
  const kho = getStorage(getApp());
  const bay = new Date();
  const thang = `${bay.getFullYear()}${hai(bay.getMonth() + 1)}`;
  const kq = [];
  for (let i = 0; i < dsCho.length; i++) {
    const a = dsCho[i];
    const path = `trai/${maTrai}/${loai}/${thang}/${Date.now()}_${i}_${Math.random().toString(36).slice(2, 7)}.jpg`;
    const blob = await layBlob(a.uri);
    try {
      await uploadBytes(ref(kho, path), blob, { contentType: 'image/jpeg', customMetadata: { nguoi: ma } });
    } finally {
      if (blob && typeof blob.close === 'function') blob.close();
    }
    const url = await getDownloadURL(ref(kho, path));
    kq.push({ url, path, luc: chuLuc(a.luc || Date.now()), nguoi: ma, nguon: a.nguon === 'thu_vien' ? 'thu_vien' : 'chup' });
  }
  return kq;
};

// ---- Xóa ảnh trên Storage (khi xóa sự kiện). Lỗi bỏ qua (ảnh đã xóa trước đó...)
export const xoaAnhTrenKho = async (dsAnh) => {
  if (!Array.isArray(dsAnh) || !dsAnh.length) return;
  const kho = getStorage(getApp());
  await Promise.all(dsAnh.filter((a) => a && a.path).map((a) => deleteObject(ref(kho, a.path)).catch(() => {})));
};
// Gom ảnh của nhiều dòng (VD "Làm lại từ đầu")
export const xoaAnhCuaNhieuDong = async (cacDong) => {
  const tat = [];
  (Array.isArray(cacDong) ? cacDong : []).forEach((d) => { if (d && Array.isArray(d.anh)) tat.push(...d.anh); });
  for (let i = 0; i < tat.length; i += 20) await xoaAnhTrenKho(tat.slice(i, i + 20));
};

// ========================================================
// 📷 KHUNG CHỤP ẢNH TRONG FORM: ảnh nhỏ xem trước (bấm ✕ để bỏ) + nút "Chụp ảnh (x/3)"
// anh: mảng ảnh đang chờ [{ uri, luc }]; setAnh: đổi mảng
// ========================================================
export function KhungChupAnh({ anh, setAnh, toiDa = TOI_DA_ANH, mau = '#495057' }) {
  const [dangChup, setDangChup] = useState(false);
  const ds = Array.isArray(anh) ? anh : [];
  const conCho = toiDa - ds.length;
  const lam = async (cach) => {
    setDangChup(true);
    try {
      if (cach === 'thu_vien') {
        const moi = await chonTuThuVien(conCho);
        if (moi.length) setAnh([...ds, ...moi].slice(0, toiDa));
      } else {
        const a = await chupMotAnh();
        if (a) setAnh([...ds, a]);
      }
    } catch (e) {
      Alert.alert('Lỗi', cach === 'thu_vien' ? 'Chưa chọn được ảnh, vui lòng thử lại.' : 'Chưa chụp được ảnh, vui lòng thử lại.');
    }
    setDangChup(false);
  };
  const chup = () => {
    if (conCho <= 0) return;
    if (!laChuTrai()) return lam('chup'); // 🔐 thành viên: chỉ chụp tại chỗ
    // 👑 Chủ trại: chọn chụp hoặc lấy ảnh có sẵn (chờ hộp hỏi đóng hẳn rồi mới mở camera / thư viện)
    const sau = (cach) => setTimeout(() => lam(cach), Platform.OS === 'ios' ? 350 : 0);
    Alert.alert('Thêm ảnh', `Còn thêm được ${conCho} ảnh.`, [
      { text: '📷 Chụp ảnh', onPress: () => sau('chup') },
      { text: '🖼 Chọn từ thư viện', onPress: () => sau('thu_vien') },
      { text: 'Hủy', style: 'cancel' },
    ]);
  };
  return (
    <View style={{ marginTop: 6, marginBottom: 4 }}>
      <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#495057', marginBottom: 6 }}>Ảnh chụp (nếu có):</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
        {ds.map((a, i) => (
          <View key={`${a.uri}_${i}`} style={{ width: 64, height: 64 }}>
            <Image source={{ uri: a.uri }} style={{ width: 64, height: 64, borderRadius: 8, backgroundColor: '#e9ecef' }} />
            <TouchableOpacity onPress={() => Alert.alert('Bỏ ảnh này?', 'Ảnh vừa chụp sẽ không được lưu.', [{ text: 'Hủy', style: 'cancel' }, { text: 'Bỏ ảnh', style: 'destructive', onPress: () => setAnh(ds.filter((_, j) => j !== i)) }])} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={{ position: 'absolute', top: -6, right: -6, width: 22, height: 22, borderRadius: 11, backgroundColor: '#dc3545', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#ffffff' }}>
              <Text style={{ color: '#ffffff', fontSize: 11, fontWeight: '900' }}>✕</Text>
            </TouchableOpacity>
          </View>
        ))}
        {ds.length < toiDa && (
          <TouchableOpacity onPress={chup} disabled={dangChup} activeOpacity={0.7}
            style={{ height: 64, minWidth: 64, paddingHorizontal: 10, borderRadius: 8, borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#adb5bd', alignItems: 'center', justifyContent: 'center', backgroundColor: '#f8f9fa' }}>
            {dangChup ? <ActivityIndicator color={mau} /> : (<>
              <Text style={{ fontSize: 20 }}>📷</Text>
              <Text style={{ fontSize: 10.5, color: '#6c757d', fontWeight: '700' }}>{laChuTrai() ? 'Thêm' : 'Chụp'} ({ds.length}/{toiDa})</Text>
            </>)}
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

// ========================================================
// 🖼 HÀNG ẢNH NHỎ TRONG LỊCH SỬ: bấm vào để xem to, vuốt qua lại
// ========================================================
export function HangAnh({ anh, co = 40 }) {
  const [xem, setXem] = useState(-1);
  const ds = (Array.isArray(anh) ? anh : []).filter((a) => a && a.url);
  if (!ds.length) return null;
  const { width: rong } = Dimensions.get('window');
  return (
    <>
      <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
        {ds.map((a, i) => (
          <TouchableOpacity key={a.path || a.url} onPress={() => setXem(i)} activeOpacity={0.8}>
            <Image source={{ uri: a.url }} style={{ width: co, height: co, borderRadius: 6, backgroundColor: '#e9ecef' }} />
            {a.nguon === 'thu_vien' ? <View style={{ position: 'absolute', right: 2, bottom: 2, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 4, paddingHorizontal: 2 }}><Text style={{ fontSize: 9, color: '#ffffff' }}>🖼</Text></View> : null}
          </TouchableOpacity>
        ))}
      </View>
      <Modal visible={xem >= 0} transparent animationType="fade" onRequestClose={() => setXem(-1)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.94)' }}>
          <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false}
            contentOffset={{ x: Math.max(0, xem) * rong, y: 0 }} style={{ flex: 1 }}>
            {ds.map((a) => (
              <View key={`to_${a.path || a.url}`} style={{ width: rong, flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                <Image source={{ uri: a.url }} resizeMode="contain" style={{ width: rong, height: '78%' }} />
                <Text style={{ color: '#dee2e6', fontSize: 13, marginTop: 10 }}>{a.nguon === 'thu_vien' ? `🖼 Từ thư viện · thêm lúc ${a.luc || ''}` : `📷 Chụp ${a.luc || ''}`}{a.nguoi ? ` · ${a.nguoi === 'CHU' ? 'Chủ trại' : a.nguoi}` : ''}</Text>
              </View>
            ))}
          </ScrollView>
          {ds.length > 1 && <Text style={{ position: 'absolute', bottom: Platform.OS === 'ios' ? 50 : 30, alignSelf: 'center', color: '#adb5bd', fontSize: 12 }}>Vuốt ngang để xem ảnh khác ({ds.length} ảnh)</Text>}
          <TouchableOpacity onPress={() => setXem(-1)} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            style={{ position: 'absolute', top: Platform.OS === 'ios' ? 56 : 24, right: 18, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.15)' }}>
            <Text style={{ color: '#ffffff', fontSize: 15, fontWeight: 'bold' }}>Đóng ✕</Text>
          </TouchableOpacity>
        </View>
      </Modal>
    </>
  );
}

// ========================================================
// ✏️ KHUNG ẢNH KHI SỬA: ảnh đã lưu (bấm ✕ để bỏ) + chụp thêm (tổng tối đa 3)
// anhCu: ảnh đã lưu còn giữ [{ url, path... }] ; anhMoi: ảnh vừa chụp chờ gửi [{ uri, luc }]
// ========================================================
export function KhungSuaAnh({ anhCu, setAnhCu, anhMoi, setAnhMoi, toiDa = TOI_DA_ANH, mau }) {
  const cu = (Array.isArray(anhCu) ? anhCu : []).filter((a) => a && a.url);
  const conCho = Math.max(0, toiDa - cu.length);
  return (
    <View>
      {cu.length > 0 && (
        <View style={{ marginTop: 6 }}>
          <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#495057', marginBottom: 6 }}>Ảnh đã lưu (bấm ✕ để xóa):</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {cu.map((a) => (
              <View key={a.path || a.url} style={{ width: 64, height: 64 }}>
                <Image source={{ uri: a.url }} style={{ width: 64, height: 64, borderRadius: 8, backgroundColor: '#e9ecef' }} />
                <TouchableOpacity onPress={() => Alert.alert('Xóa ảnh này?', 'Ảnh sẽ bị xóa hẳn khi bạn bấm Lưu.', [{ text: 'Hủy', style: 'cancel' }, { text: 'Xóa ảnh', style: 'destructive', onPress: () => setAnhCu(cu.filter((x) => x !== a)) }])} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  style={{ position: 'absolute', top: -6, right: -6, width: 22, height: 22, borderRadius: 11, backgroundColor: '#dc3545', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#ffffff' }}>
                  <Text style={{ color: '#ffffff', fontSize: 11, fontWeight: '900' }}>✕</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        </View>
      )}
      {conCho > 0 ? <KhungChupAnh anh={anhMoi} setAnh={setAnhMoi} toiDa={conCho} mau={mau} /> : null}
    </View>
  );
}

// Có thay đổi ảnh khi sửa không?
export const coDoiAnh = (anhGoc, anhCuGiuLai, anhMoi) =>
  (Array.isArray(anhMoi) && anhMoi.length > 0) || (Array.isArray(anhGoc) ? anhGoc.length : 0) !== (Array.isArray(anhCuGiuLai) ? anhCuGiuLai.length : 0);

// Chốt ảnh sau khi sửa: gửi ảnh mới, xóa ảnh bị bỏ trên kho. Trả về mảng ảnh cuối cùng để lưu.
// Gửi ảnh mới lỗi -> ném ra (ảnh cũ bị bỏ CHƯA xóa, để không mất ảnh)
export const chotAnhSauSua = async ({ anhGoc, anhCuGiuLai, anhMoi, loai }) => {
  const giu = (Array.isArray(anhCuGiuLai) ? anhCuGiuLai : []).filter((a) => a && a.url);
  const moi = await taiAnhLen(anhMoi, loai);
  const conPath = new Set(giu.map((a) => a.path));
  const boDi = (Array.isArray(anhGoc) ? anhGoc : []).filter((a) => a && a.path && !conPath.has(a.path));
  if (boDi.length) xoaAnhTrenKho(boDi);
  return [...giu, ...moi];
};