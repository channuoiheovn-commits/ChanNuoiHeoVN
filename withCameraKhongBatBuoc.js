// 📷 Plugin nhỏ cho Android: khai báo camera là "KHÔNG BẮT BUỘC".
// Lý do: thêm quyền CAMERA (expo-image-picker) làm Google Play tự hiểu máy PHẢI có camera sau
// -> loại bỏ máy tính bảng chỉ có camera trước, Chromebook, TV, xe hơi...
// Ở đây ghi rõ android:required="false" -> các máy đó vẫn cài được app, chỉ không chụp ảnh được.
const { withAndroidManifest } = require('expo/config-plugins');

const CAC_TINH_NANG = [
  'android.hardware.camera',
  'android.hardware.camera.any',
  'android.hardware.camera.autofocus',
  'android.hardware.camera.front',
];

module.exports = function withCameraKhongBatBuoc(config) {
  return withAndroidManifest(config, (cfg) => {
    const m = cfg.modResults.manifest;
    m.$ = m.$ || {};
    if (!m.$['xmlns:tools']) m.$['xmlns:tools'] = 'http://schemas.android.com/tools';
    const ds = Array.isArray(m['uses-feature']) ? m['uses-feature'] : [];
    CAC_TINH_NANG.forEach((ten) => {
      let f = ds.find((x) => x && x.$ && x.$['android:name'] === ten);
      if (!f) { f = { $: { 'android:name': ten } }; ds.push(f); }
      f.$['android:required'] = 'false';
      f.$['tools:replace'] = 'android:required'; // thư viện nào lỡ ghi "bắt buộc" cũng bị ghi đè
    });
    m['uses-feature'] = ds;
    return cfg;
  });
};