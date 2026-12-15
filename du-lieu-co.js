// Dữ liệu cờ tự động: tướng, tộc, hệ, kỹ năng, vật phẩm, lõi, quái. Muốn chỉnh số thì chỉnh ở đây.

const CO_DATA = (() => {
// Mỗi hệ và tộc có mốc 2 / 4 / 6 quân KHÁC NHAU trên sân.
const STEPS = [2, 4, 6];
const pct = (list) => list.map((v) => `${Math.round(v * 100)}%`).join(' / ');
const trait = (values, text) => ({ values, text: (n) => text.replace('#', n === undefined ? pct(values) : pct([values[n]])) });
const EL_BONUS = {
  kim:  trait([.2, .45, .9], 'Quân Kim: Công +#'),
  moc:  trait([.07, .14, .24], 'Quân Mộc: mỗi đòn hồi # Máu'),
  thuy: trait([.15, .3, .45], 'Quân Thủy: giảm # sát thương'),
  hoa:  trait([.4, .8, 1.3], 'Quân Hỏa: đòn lan sang bên #'),
  tho:  trait([.25, .55, 1], 'Quân Thổ: Máu +#'),
};
const CLANS = {
  dungsi:  { name: 'Dũng Sĩ', icon: '⚔️', color: '#e2574c', ...trait([.25, .5, .8], 'Dũng Sĩ: # tỉ lệ chí mạng (gấp đôi)') },
  thanlinh:{ name: 'Thần Linh', icon: '✨', color: '#e8c24a', ...trait([.3, .7, 1.3], 'Thần Linh: kỹ năng mạnh hơn #') },
  yeuquai: { name: 'Yêu Quái', icon: '👹', color: '#a45be0', ...trait([.2, .4, .75], 'Yêu Quái: hút Máu # sát thương') },
  danlanh: { name: 'Dân Lành', icon: '🏡', color: '#6cc0a8', ...trait([.3, .65, 1.1], 'Dân Lành: khiên bằng # Máu') },
  muusi:   { name: 'Mưu Sĩ', icon: '🪭', color: '#6f8df0', values: [1, 2, 4], text: (n) => `Mưu Sĩ: đầu trận làm choáng ${n === undefined ? '1 / 2 / 4' : [1, 2, 4][n]} địch mạnh nhất` },
};

const SKILLS = {
  blast:  { icon: '💥', power: 2.6, text: 'Đòn cực mạnh vào một địch (260% Công)' },
  sweep:  { icon: '🌪️', power: .95, text: 'Đánh mọi địch trên sân (95% Công)' },
  row:    { icon: '➖', power: 1.3, text: 'Đánh cả hàng địch (130% Công)' },
  snipe:  { icon: '🎯', power: 2.4, text: 'Đánh địch ít Máu nhất (240% Công)' },
  stun:   { icon: '💫', power: 1.7, text: 'Đánh mạnh (170% Công) và làm choáng 1 lượt' },
  drain:  { icon: '🩸', power: 2, text: 'Đánh mạnh (200% Công), hồi Máu bằng sát thương' },
  rage:   { icon: '😡', power: .5, text: 'Công +50% tới hết trận, rồi đánh' },
  heal:   { icon: '💚', power: .45, text: 'Hồi Máu cho 2 đồng đội yếu nhất, rồi đánh' },
  shield: { icon: '🛡️', power: .22, text: 'Tạo khiên cho cả đội, rồi đánh' },
};

// id: [giá, tộc, Công, Máu, kỹ năng, tên kỹ năng]
const HEROES = Object.fromEntries(Object.entries({
  cuoi:     [1, 'danlanh', 18, 120, 'heal', 'Lá Đa Cải Tử'],
  sodua:    [1, 'danlanh', 24, 110, 'stun', 'Lăn Tròn'],
  tam:      [1, 'danlanh', 18, 125, 'heal', 'Bống Bống Bang Bang'],
  antiem:   [1, 'danlanh', 26, 105, 'row', 'Mưa Dưa Hấu'],
  langlieu: [1, 'danlanh', 20, 120, 'shield', 'Bánh Chưng Bánh Giầy'],
  danlang:  [1, 'danlanh', 25, 115, 'rage', 'Đồng Lòng'],
  alice:    [1, 'danlanh', 26, 105, 'rage', 'Bánh Phóng To'],
  lythong:  [1, 'muusi', 29, 100, 'snipe', 'Cướp Công'],
  cam:      [1, 'muusi', 28, 95, 'drain', 'Giả Làm Tấm'],
  batgioi:  [1, 'dungsi', 24, 135, 'row', 'Đinh Ba Chín Răng'],
  satang:   [1, 'dungsi', 23, 135, 'shield', 'Trượng Hàng Yêu'],

  chu:         [2, 'danlanh', 36, 175, 'shield', 'Gậy Nón Thần'],
  tiendung:    [2, 'thanlinh', 32, 185, 'shield', 'Màn Lụa Tiên'],
  batrieu:     [2, 'dungsi', 48, 165, 'row', 'Cưỡi Voi Xông Trận'],
  auco:        [2, 'thanlinh', 34, 185, 'heal', 'Trăm Trứng Nở'],
  chantinh:    [2, 'yeuquai', 44, 185, 'drain', 'Nuốt Chửng'],
  daibang:     [2, 'yeuquai', 50, 145, 'snipe', 'Quắp Mồi'],
  thuytinh:    [2, 'thanlinh', 45, 165, 'sweep', 'Dâng Nước'],
  duongtang:   [2, 'muusi', 28, 200, 'heal', 'Tụng Kinh'],
  bachcottinh: [2, 'yeuquai', 46, 160, 'drain', 'Ba Lần Biến Hóa'],
  honghainhi:  [2, 'yeuquai', 48, 145, 'row', 'Tam Muội Chân Hỏa'],
  athena:      [2, 'thanlinh', 36, 200, 'shield', 'Khiên Thần'],
  loki:        [2, 'muusi', 50, 145, 'snipe', 'Đánh Lừa'],
  sherlock:    [2, 'muusi', 47, 150, 'stun', 'Suy Luận'],
  frankenstein:[2, 'yeuquai', 42, 205, 'rage', 'Nổi Giận'],

  llq:         [3, 'thanlinh', 66, 255, 'sweep', 'Rồng Gọi Sóng'],
  sontinh:     [3, 'thanlinh', 58, 300, 'stun', 'Dời Non'],
  giong:       [3, 'dungsi', 72, 250, 'sweep', 'Nhổ Tre Quét Giặc'],
  thachsanh:   [3, 'dungsi', 70, 260, 'blast', 'Rìu Bổ Chằn Tinh'],
  ngokhong:    [3, 'dungsi', 76, 235, 'blast', 'Gậy Như Ý'],
  nguumavuong: [3, 'yeuquai', 62, 310, 'stun', 'Húc Đổ Núi'],
  zeus:        [3, 'thanlinh', 72, 225, 'sweep', 'Sấm Sét'],
  hercules:    [3, 'dungsi', 66, 285, 'rage', 'Mười Hai Kỳ Công'],
  thor:        [3, 'dungsi', 70, 255, 'stun', 'Búa Sấm'],
  dracula:     [3, 'yeuquai', 68, 245, 'drain', 'Nụ Hôn Đêm'],
}).map(([id, [cost, clan, atk, hp, skill, skillName]]) => [id, { cost, clan, atk, hp, skill, skillName }]));

// Vật phẩm: 4 nguyên liệu, ghép 2 cái bất kỳ ra 1 trong 10 món xịn.
const ITEMS = {
  kiem:  { name: 'Kiếm Sắt', icon: '🗡️', img: 'v_kiem', part: true, atk: .2, text: 'Công +20%' },
  giap:  { name: 'Khiên Đồng', icon: '🛡️', img: 'v_giap', part: true, guard: .1, text: 'Giảm 10% sát thương' },
  ngoc:  { name: 'Ngọc Lam', icon: '🔮', img: 'v_ngoc', part: true, energy: 20, text: 'Năng lượng ban đầu +20' },
  banh:  { name: 'Bánh Chưng', icon: '🍱', img: 'v_banh', part: true, hp: .2, text: 'Máu +20%' },

  guom:    { name: 'Gươm Thuận Thiên', icon: '⚔️', img: 'v_guom', from: 'kiem+kiem', atk: .45, crit: .3, text: 'Công +45%, 30% chí mạng' },
  riu:     { name: 'Rìu Thần', icon: '🪓', img: 'v_riu', from: 'kiem+giap', atk: .25, guard: .1, splash: .5, text: 'Công +25%, giảm 10% sát thương, đòn lan 50%' },
  nothan:  { name: 'Nỏ Thần', icon: '🏹', img: 'nothan', from: 'kiem+ngoc', atk: .25, energy: 20, double: true, text: 'Công +25%, bắn thêm một địch khác (50%)' },
  nanh:    { name: 'Nanh Chằn Tinh', icon: '🦷', img: 'v_nanh', from: 'kiem+banh', atk: .25, hp: .2, steal: .3, text: 'Công +25%, Máu +20%, hút Máu 30%' },
  giapsat: { name: 'Áo Giáp Sắt', icon: '🥋', img: 'v_giapsat', from: 'giap+giap', guard: .25, thorns: .3, text: 'Giảm 25% sát thương, phản lại 30%' },
  longngong:{ name: 'Áo Lông Ngỗng', icon: '🪶', img: 'longngong', from: 'giap+ngoc', guard: .1, energy: 20, shield: .35, calm: true, text: 'Khiên bằng 35% Máu, không bị choáng' },
  mairua:  { name: 'Mai Rùa Vàng', icon: '🐢', img: 'v_mairua', from: 'giap+banh', guard: .1, hp: .25, regen: .1, text: 'Máu +25%, giảm 10% sát thương, mỗi lượt hồi 10%' },
  dan:     { name: 'Cây Đàn Thần', icon: '🎸', img: 'cayDan', from: 'ngoc+ngoc', energy: 50, spell: .6, text: 'Năng lượng ban đầu +50, kỹ năng mạnh hơn 60%' },
  niecom:  { name: 'Niêu Cơm Thần', icon: '🍲', img: 'niecom', from: 'ngoc+banh', energy: 20, hp: .2, feed: .06, text: 'Máu +20%, mỗi lượt cả đội hồi 6% Máu' },
  quathi:  { name: 'Quả Thị', icon: '🍊', img: 'quathi', from: 'banh+banh', hp: .3, revive: .45, text: 'Máu +30%, gục lần đầu thì sống lại' },
};

// Lõi nâng cấp: chọn 1 trong 3, có tác dụng tới hết ván.
const CORES = {
  thanthep:  { name: 'Thân Thép', icon: '🧱', text: 'Cả đội: Máu +18%', hp: .18 },
  quyettam:  { name: 'Quyết Thắng', icon: '🔥', text: 'Cả đội: Công +15%', atk: .15 },
  khaithong: { name: 'Khai Thông', icon: '🔮', text: 'Cả đội: Năng lượng ban đầu +35', energy: 35 },
  hutmau:    { name: 'Khát Máu', icon: '🩸', text: 'Cả đội: hút Máu 12%', steal: .12 },
  tienphong: { name: 'Tiên Phong', icon: '🛡️', text: 'Hàng trước: khiên bằng 35% Máu', frontShield: .35 },
  hauphuong: { name: 'Hậu Phương', icon: '🏹', text: 'Hàng sau: Công +30%', backAtk: .3 },
  khacche:   { name: 'Khắc Chế', icon: '☯️', text: 'Đánh khắc hệ: sát thương gấp đôi (thay vì +50%)', clash: 2 },
  ketnghia:  { name: 'Kết Nghĩa', icon: '🤝', text: 'Mỗi tộc đang có từ 2 quân được tính thêm 1 quân', clanPlus: 1 },
  donghanh:  { name: 'Thêm Đồng Đội', icon: '👥', text: 'Được đặt thêm 1 quân trên sân', slot: 1 },
  khovang:   { name: 'Kho Vàng', icon: '💰', text: 'Nhận ngay 12 vàng', gold: 12 },
  khothoc:   { name: 'Kho Thóc', icon: '🌾', text: 'Tiền lãi tối đa tăng từ 5 lên 8, nhận ngay 5 vàng', interest: 8, gold: 5 },
  thoren:    { name: 'Thợ Rèn', icon: '⚒️', text: 'Nhận ngay 3 nguyên liệu', parts: 3 },
  hocnhanh:  { name: 'Học Nhanh', icon: '📘', text: 'Nhận ngay 8 kinh nghiệm', xp: 8 },
  doiquan:   { name: 'Khách Quen', icon: '🎲', text: 'Mỗi vòng được đổi cửa hàng miễn phí 1 lần', freeRoll: 1 },
  thuoctien: { name: 'Thuốc Tiên', icon: '🌿', text: 'Hồi 20 Máu cho người chơi', heal: 20 },
};

// Quái: không có tộc, có hệ để vẫn áp dụng tương khắc.
const CREEPS = {
  q_cua:         { el: 'tho', name: 'Cua Đá', icon: '🦀', atk: 14, hp: 70, skill: 'blast', skillName: 'Càng Kẹp' },
  q_soi:         { el: 'kim', name: 'Sói Bóng Đêm', icon: '🐺', atk: 52, hp: 300, skill: 'snipe', skillName: 'Vồ Mồi' },
  q_caytinh:     { el: 'moc', name: 'Mộc Tinh', icon: '🌲', atk: 78, hp: 700, skill: 'stun', skillName: 'Rễ Trói' },
  q_hotinh:      { el: 'hoa', name: 'Hồ Ly Chín Đuôi', icon: '🦊', atk: 115, hp: 900, skill: 'row', skillName: 'Lửa Hồ Ly' },
  q_thuongluong: { el: 'thuy', name: 'Thuồng Luồng', icon: '🐉', atk: 200, hp: 4000, skill: 'sweep', skillName: 'Cuồng Phong Thủy Quái' },
};
// Các đợt quái theo thứ tự gặp: [quái, ô đứng]
const WAVES = [
  [['q_cua', 2], ['q_cua', 4]],
  [['q_soi', 2], ['q_soi', 3], ['q_soi', 4]],
  [['q_caytinh', 2], ['q_caytinh', 4], ['q_soi', 9], ['q_soi', 10]],
  [['q_hotinh', 1], ['q_hotinh', 3], ['q_hotinh', 5], ['q_caytinh', 9], ['q_caytinh', 10]],
  [['q_thuongluong', 3], ['q_hotinh', 1], ['q_hotinh', 5]],
];

return { STEPS, EL_BONUS, CLANS, SKILLS, HEROES, ITEMS, CORES, CREEPS, WAVES };
})();
if (typeof module !== 'undefined') module.exports = CO_DATA;
