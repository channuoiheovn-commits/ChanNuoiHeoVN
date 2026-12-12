// ⌨️ Chiều cao bàn phím đang mở (0 = đóng). Dùng để chừa chỗ dưới cửa sổ nhập liệu,
// để ô ghi chú / ô cuối form không bị bàn phím che và vẫn vuốt lên xem được.
import { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';

export const useChieuCaoBanPhim = () => {
  const [cao, setCao] = useState(0);
  useEffect(() => {
    const mo = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', (e) => setCao((e && e.endCoordinates && e.endCoordinates.height) || 0));
    const dong = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setCao(0));
    return () => { mo.remove(); dong.remove(); };
  }, []);
  return cao;
};