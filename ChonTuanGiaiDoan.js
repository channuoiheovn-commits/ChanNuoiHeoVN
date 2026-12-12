// ========================================================
// 🐷 CHỌN TUẦN TUỔI THEO GIAI ĐOẠN (giống bảng giai đoạn ở tab Heo thịt)
// Các ô tuần hiện sẵn dưới từng giai đoạn, chạm 1 tuần để chọn (không cần bung giai đoạn).
// Bán / Hao hụt: giai đoạn không có heo thì ẩn cho gọn.
// Dùng cho: Nhập đàn (chọn tuần tuổi heo nhập) · Bán heo / Hao hụt (chọn tuần có heo).
//
//  props:
//   chon       : tuần đang chọn (số) hoặc null
//   onChon     : (tuan) => void
//   soTheoTuan : { [tuan]: soCon } — có thì hiện số con và chỉ cho chọn tuần còn heo;
//                bỏ trống (Nhập đàn) thì tuần nào cũng chọn được
//   mau        : màu nhấn của thao tác
// ========================================================
import React from 'react';
import { View, TouchableOpacity } from 'react-native';
import { Text } from './ChuCoDinh'; // 🔠 Text / TextInput có chỉnh cỡ chữ theo Cài đặt

export const GIAI_DOAN_TUAN = [
  { ma: 'gd2', ten: 'Cai Sữa', phu: '2 – 4 tuần', tu: 2, den: 4 },
  { ma: 'gd3', ten: '10 – 30 kg', phu: '5 – 9 tuần', tu: 5, den: 9 },
  { ma: 'gd4', ten: '30 – 60 kg', phu: '10 – 15 tuần', tu: 10, den: 15 },
  { ma: 'gd5', ten: '60 – 100 kg', phu: '16 – 20 tuần', tu: 16, den: 20 },
  { ma: 'gd6', ten: '100 – 130 kg', phu: '21 – 25 tuần', tu: 21, den: 25, do: true },
  { ma: 'gd7', ten: '130 kg – Xuất Chuồng', phu: '26 – 30 tuần trở lên', tu: 26, den: 30, do: true },
];

export default function ChonTuanGiaiDoan({ chon, onChon, soTheoTuan, mau = '#e65100' }) {
  const coSo = !!soTheoTuan;

  return (
    <View style={{ gap: 6 }}>
      {GIAI_DOAN_TUAN.map((gd) => {
        const cacT = [];
        for (let t = gd.tu; t <= gd.den; t++) cacT.push({ tuoi: t, so: coSo ? Number(soTheoTuan[t]) || 0 : null });
        const tong = coSo ? cacT.reduce((a, x) => a + x.so, 0) : null;
        const coChon = chon && Number(chon) >= gd.tu && Number(chon) <= gd.den;
        const mauGd = gd.do ? '#c82333' : '#137333';
        if (coSo && tong === 0) return null; // giai đoạn không có heo (Bán / Hao hụt): ẩn
        return (
          <View key={gd.ma} style={{ borderWidth: coChon ? 1.5 : 1, borderColor: coChon ? mau : (gd.do ? '#f5c6cb' : '#dee2e6'), borderRadius: 10, overflow: 'hidden', backgroundColor: '#f8f9fa' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', paddingTop: 8, paddingBottom: 6, paddingHorizontal: 12 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#1a1f23' }}>Giai đoạn {gd.ten}</Text>
                <Text style={{ fontSize: 10.5, color: '#8a929a' }}>{gd.phu}</Text>
              </View>
              {coChon ? <Text style={{ fontSize: 12.5, fontWeight: '900', color: mau, marginRight: 6 }}>✓ {chon} tuần</Text> : null}
              {coSo ? <Text style={{ fontSize: 14, fontWeight: '900', color: tong > 0 ? mauGd : '#adb5bd' }}>{tong} con</Text> : null}
            </View>
            {(
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5, paddingHorizontal: 12, paddingBottom: 10, backgroundColor: '#f8f9fa' }}>
                {cacT.map((x) => {
                  const bat = Number(chon) === x.tuoi;
                  const khoa = coSo && x.so <= 0;
                  return (
                    <TouchableOpacity key={`t_${x.tuoi}`} activeOpacity={0.6} disabled={khoa} onPress={() => onChon(x.tuoi)}
                      style={{ width: '18.5%', paddingVertical: 6, alignItems: 'center', borderRadius: 7, backgroundColor: bat ? mau : '#ffffff', borderWidth: 1, borderColor: bat ? mau : (khoa ? '#eef0f2' : (gd.do ? '#f5c6cb' : '#c8e6c9')) }}>
                      <Text style={{ fontSize: 12, fontWeight: '900', color: bat ? '#ffffff' : (khoa ? '#adb5bd' : mauGd) }}>{x.tuoi} Tuần</Text>
                      {coSo ? <Text style={{ fontSize: 10.5, color: bat ? '#ffffff' : (khoa ? '#ced4da' : '#495057') }}>{x.so} con</Text> : null}
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}