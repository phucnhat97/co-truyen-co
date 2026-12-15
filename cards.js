// Dữ liệu lá bài. Thêm vùng mới thì thêm vào đây.
// Ngũ hành: khắc thì +Công, sinh thì +Thủ.
const ELEMENTS = {
  kim:  { name: 'Kim',  icon: '⚙️', beats: 'moc',  feeds: 'thuy' },
  moc:  { name: 'Mộc',  icon: '🌿', beats: 'tho',  feeds: 'hoa' },
  thuy: { name: 'Thủy', icon: '💧', beats: 'hoa',  feeds: 'moc' },
  hoa:  { name: 'Hỏa',  icon: '🔥', beats: 'kim',  feeds: 'tho' },
  tho:  { name: 'Thổ',  icon: '⛰️', beats: 'thuy', feeds: 'kim' },
};

const CARDS = {
  cuoi:    { el: 'moc', name: 'Chú Cuội', icon: '🌳', type: 'char', cost: 1, atk: 1, def: 3, text: 'Triệu hồi: xem 1 Bẫy của địch' },
  sodua:   { el: 'moc', name: 'Sọ Dừa', icon: '🥥', type: 'char', cost: 1, atk: 1, def: 2, text: 'Sống qua 2 lượt thì thành 4/4' },
  tam:     { el: 'moc', name: 'Cô Tấm', icon: '👘', type: 'char', cost: 2, atk: 1, def: 3, text: 'Bị hạ lần đầu thì quay về tay' },
  antiem:  { el: 'hoa', name: 'Mai An Tiêm', icon: '🍉', type: 'char', cost: 2, atk: 2, def: 3, text: 'Cuối lượt: hồi 1 Máu' },
  langlieu:{ el: 'tho', name: 'Lang Liêu', icon: '🍚', type: 'char', cost: 2, atk: 2, def: 2, text: 'Triệu hồi: rút 1 lá' },
  chu:     { el: 'thuy', name: 'Chử Đồng Tử', icon: '🎣', type: 'char', cost: 3, atk: 3, def: 3, text: 'Phép kế tiếp rẻ hơn 2 Năng lượng' },
  tiendung:{ el: 'kim', name: 'Tiên Dung', icon: '👸', type: 'char', cost: 3, atk: 2, def: 4, text: 'Đồng đội +1 Thủ' },
  batrieu: { el: 'kim', name: 'Bà Triệu', icon: '🐘', type: 'char', cost: 4, atk: 5, def: 3, haste: true, text: 'Đánh được ngay khi ra sân' },
  auco:    { el: 'hoa', name: 'Âu Cơ', icon: '🕊️', type: 'char', cost: 4, atk: 3, def: 5, text: 'Triệu hồi: gọi 1 Con Lạc 1/1' },
  llq:     { el: 'thuy', name: 'Lạc Long Quân', icon: '🐉', type: 'char', cost: 5, atk: 5, def: 5, text: 'Triệu hồi: phá 1 Bẫy của địch' },
  sontinh: { el: 'tho', name: 'Sơn Tinh', icon: '⛰️', type: 'char', cost: 5, atk: 4, def: 6, taunt: true, text: 'Địch phải đánh lá này trước' },
  giong:   { el: 'kim', name: 'Thánh Gióng', icon: '🐎', type: 'char', cost: 6, atk: 7, def: 6, sweep: true, text: 'Đánh trúng mọi lá địch' },

  niecom:  { name: 'Niêu Cơm Thần', icon: '🍲', type: 'spell', cost: 2, text: 'Hồi 4 Máu' },
  cayDan:  { name: 'Cây Đàn Thần', icon: '🎸', type: 'spell', cost: 3, text: 'Địch không tấn công được 1 lượt' },
  gaynon:  { name: 'Gậy và Nón Thần', icon: '👒', type: 'spell', cost: 3, text: 'Gọi lại 1 nhân vật đã bị hạ' },
  dangnuoc:{ name: 'Dâng Nước', icon: '🌊', type: 'spell', cost: 4, text: 'Mọi nhân vật -3 Thủ trong lượt này' },

  nothan:  { name: 'Nỏ Thần', icon: '🏹', type: 'trap', cost: 3, text: 'Khi bị tấn công: tiêu diệt kẻ tấn công' },
  quathi:  { name: 'Quả Thị', icon: '🍊', type: 'trap', cost: 1, text: 'Khi bị tấn công: giấu lá bị đánh về tay' },
  khacnhap:{ name: 'Khắc Nhập', icon: '🎋', type: 'trap', cost: 2, text: 'Khi bị tấn công: lá đó nghỉ 2 lượt' },
  longngong:{ name: 'Áo Lông Ngỗng', icon: '🪶', type: 'trap', cost: 2, text: 'Khi bị tấn công: chuyển đòn sang lá khác của nó' },

  // Phe Trùm
  thachsanh:{ el: 'moc', name: 'Thạch Sanh (bị viết sai)', icon: '🪓', type: 'char', cost: 5, atk: 6, def: 6, spellproof: true, text: 'Không bị Phép tác động' },
  lythong: { el: 'kim', name: 'Lý Thông', icon: '🦊', type: 'char', cost: 2, atk: 3, def: 4, text: 'Triệu hồi: rút 1 lá' },
  chantinh:{ el: 'thuy', name: 'Chằn Tinh', icon: '🐍', type: 'char', cost: 4, atk: 6, def: 5, text: 'Quái trong hang' },
  daibang: { el: 'hoa', name: 'Đại Bàng', icon: '🦅', type: 'char', cost: 3, atk: 5, def: 3, haste: true, text: 'Đánh được ngay khi ra sân' },
  danlang: { el: 'tho', name: 'Dân Làng Bị Lừa', icon: '🧑‍🌾', type: 'char', cost: 1, atk: 2, def: 4, text: 'Tin lời Lý Thông' },
  tindon:  { name: 'Tin Đồn', icon: '🗣️', type: 'spell', cost: 2, text: 'Địch mất 3 Máu' },

  // Nhân vật thêm cho cờ tự động (chưa có trong bộ bài của game đấu bài)
  thuytinh:    { el: 'thuy', name: 'Thủy Tinh', icon: '🌊', type: 'char', cost: 4, atk: 5, def: 4, text: '' },
  cam:         { el: 'thuy', name: 'Cám', icon: '🧺', type: 'char', cost: 1, atk: 2, def: 2, text: '' },
  ngokhong:    { el: 'kim', name: 'Tôn Ngộ Không', icon: '🐵', type: 'char', cost: 6, atk: 7, def: 6, text: '' },
  batgioi:     { el: 'thuy', name: 'Trư Bát Giới', icon: '🐷', type: 'char', cost: 2, atk: 2, def: 4, text: '' },
  duongtang:   { el: 'tho', name: 'Đường Tăng', icon: '📿', type: 'char', cost: 3, atk: 1, def: 5, text: '' },
  satang:      { el: 'thuy', name: 'Sa Tăng', icon: '🌙', type: 'char', cost: 2, atk: 2, def: 4, text: '' },
  bachcottinh: { el: 'tho', name: 'Bạch Cốt Tinh', icon: '💀', type: 'char', cost: 3, atk: 4, def: 3, text: '' },
  honghainhi:  { el: 'hoa', name: 'Hồng Hài Nhi', icon: '👹', type: 'char', cost: 3, atk: 5, def: 3, text: '' },
  nguumavuong: { el: 'tho', name: 'Ngưu Ma Vương', icon: '🐂', type: 'char', cost: 6, atk: 6, def: 8, text: '' },
  zeus:        { el: 'hoa', name: 'Zeus', icon: '⚡', type: 'char', cost: 6, atk: 7, def: 5, text: '' },
  athena:      { el: 'kim', name: 'Athena', icon: '🦉', type: 'char', cost: 4, atk: 3, def: 6, text: '' },
  hercules:    { el: 'moc', name: 'Hercules', icon: '🦁', type: 'char', cost: 5, atk: 6, def: 7, text: '' },
  thor:        { el: 'hoa', name: 'Thor', icon: '🔨', type: 'char', cost: 5, atk: 6, def: 6, text: '' },
  loki:        { el: 'moc', name: 'Loki', icon: '🎭', type: 'char', cost: 4, atk: 5, def: 3, text: '' },
  dracula:     { el: 'hoa', name: 'Dracula', icon: '🦇', type: 'char', cost: 5, atk: 6, def: 5, text: '' },
  sherlock:    { el: 'kim', name: 'Sherlock Holmes', icon: '🔍', type: 'char', cost: 3, atk: 4, def: 3, text: '' },
  alice:       { el: 'moc', name: 'Alice', icon: '🍄', type: 'char', cost: 2, atk: 2, def: 3, text: '' },
  frankenstein:{ el: 'tho', name: 'Quái Nhân Frankenstein', icon: '🧟', type: 'char', cost: 4, atk: 4, def: 6, text: '' },

  // Quân được gọi ra
  conlac:  { el: 'thuy', name: 'Con Lạc', icon: '🐣', type: 'char', cost: 0, atk: 1, def: 1, token: true, text: '' },
};

const PLAYER_DECK = ['cuoi','sodua','tam','antiem','langlieu','chu','tiendung','batrieu','auco','llq',
  'sontinh','giong','niecom','cayDan','gaynon','dangnuoc','nothan','quathi','khacnhap','longngong'];

// Thạch Sanh luôn nằm sẵn trên tay Trùm, 19 lá còn lại được xáo.
const BOSS_DECK = [
  ...Array(4).fill('lythong'), ...Array(4).fill('chantinh'), ...Array(4).fill('daibang'),
  ...Array(4).fill('danlang'), ...Array(2).fill('tindon'), 'khacnhap',
];

if (typeof module !== 'undefined') module.exports = { ELEMENTS, CARDS, PLAYER_DECK, BOSS_DECK };
