/* CẤU HÌNH APP SỔ GIAO CA — chỉ cần sửa file này khi triển khai.
 * File này được dùng chung cho trang và cho service worker (bộ chạy nền nhận thông báo).
 */
self.SGC_CONFIG = {
  // URL Web App của Google Apps Script (kết thúc bằng /exec)
  apiUrl: 'https://script.google.com/macros/s/AKfycbwo-H59J7MXGkbUbNGWCKHTs0jvC3HnEKYBnZmNR5iwIJVZX-GZsU39oSkTCZzMkxUicA/exec',

  // Firebase: Cài đặt dự án > Chung > Ứng dụng web của bạn > cấu hình SDK
  firebase: {
    apiKey: 'AIzaSyCBjvoJmWSPyEXyqGTD6E-71ndPF9ZKdcM',
    authDomain: 'so-giao-ca-f35d4.firebaseapp.com',
    projectId: 'so-giao-ca-f35d4',
    storageBucket: 'so-giao-ca-f35d4.firebasestorage.app',
    messagingSenderId: '419982786723',
    appId: '1:419982786723:web:0257bd67ce7650c759ff16',
  },
  // Firebase: Cài đặt dự án > Cloud Messaging > Chứng chỉ đẩy web > Cặp khóa (Key pair)
  vapidKey: 'BOtpQJWZDDczgrStZOOove84IL9Cprd-AaLX5oRhfh4SgjZsQRsy1WRLlaeqKxPquJZprcPcFtN1WtZ-wpB985Y',

  kips: ['A', 'B', 'C', 'D'],

  pxNames: {
    LO_NUNG: 'PX Lò nung',
  },

  /* Bảng thông số theo phân xưởng. Khóa (LO_NUNG…) trùng cột phanXuong trên trang NguoiDung.
   * key: tên cột trên Sheet (thành ts_<key>), chỉ dùng chữ không dấu, số, gạch dưới.
   * neg: true  = giá trị có thể âm, hiện thêm nút ± (bàn phím số iPhone không có dấu trừ).
   * kind: 'text' cho giá trị có chữ/dấu gạch chéo (vd "11,2/16,6", "1h"); bỏ trống = bàn phím số.
   */
  forms: {
    LO_NUNG: [
      {
        title: 'Cấp liệu & kênh gió',
        fields: [
          { key: 'capLieuLo', label: 'Cấp liệu lò', unit: 't/h' },
          { key: 'bu02_xoay', label: '141BU02 · Xoáy' },
          { key: 'bu02_pky', label: '141BU02 · P.kỳ' },
          { key: 'bu02_domo', label: '141BU02 · Độ mở' },
          { key: 'kl01_p01', label: '141KL01-P01', unit: 'dapa', neg: true },
          { key: 'pr01_p01', label: '141PR01-P01', unit: 'dapa', neg: true },
          { key: 'thanLoThap', label: 'Than lò/tháp', unit: 't/h', kind: 'text', placeholder: 'vd 11,2/16,6' },
          { key: 'tocDoSP', label: 'Tốc độ SP', unit: 'vòng/phút' },
        ],
      },
      {
        title: 'Nhiệt độ bệ I (°C)',
        fields: [
          { key: 'be1_64', label: 'Bệ 6.4' },
          { key: 'be1_guoc', label: 'Guốc' },
          { key: 'be1_78', label: 'Bệ 7.8' },
        ],
      },
      {
        title: 'Lò & truyền động',
        fields: [
          { key: 'gb01_141', label: '141GB01', unit: '°C' },
          { key: 'viTriLo', label: 'Vị trí lò', unit: 'mm', neg: true },
          { key: 'dauBR_thap', label: 'Dầu bánh răng · phía tháp' },
          { key: 'dauBR_dc', label: 'Dầu bánh răng · phía ĐC' },
          { key: 'be01_m01', label: 'T° gối 132BE01 · M01', unit: '°C' },
          { key: 'be01_m02', label: 'T° gối 132BE01 · M02', unit: '°C' },
          { key: 'voCalciner', label: 'T° vỏ calciner (max)', unit: '°C' },
          { key: 'pc01_dc', label: '142PC01 · T° ĐC', unit: '°C' },
          { key: 'pc01_hgt', label: '142PC01 · T° HGT', unit: '°C' },
          { key: 'pc01_backstop', label: '142PC01 · T° Backstop', unit: '°C' },
        ],
      },
      {
        title: 'Nghiền than',
        fields: [
          { key: 'nt_ns', label: 'Năng suất', unit: 't/h' },
          { key: 'nt_domin', label: 'Độ mịn', unit: 'µm' },
          { key: 'gb01_150', label: '150GB01', unit: '°C' },
          { key: 'md01_150', label: '150MD01 · C.suất' },
          { key: 'nt_tgDung', label: 'Thời gian dừng', kind: 'text', placeholder: 'vd 1h' },
          { key: 'viTriDongThan', label: 'Vị trí đống than' },
        ],
      },
      {
        title: 'Dòng máy nén khí (A)',
        fields: [
          { key: 'cp01', label: '311CP01' },
          { key: 'cp02', label: '311CP02' },
          { key: 'cp03', label: '311CP03' },
        ],
      },
    ],
  },
};
