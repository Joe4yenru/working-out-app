// 預設訓練項目與小圖示。
// 圖示用一小段文字描述，座標系 48×48，面向右側為主：
//   開頭 ! 左右翻轉；q 弧形箭頭，Q 雙向弧形箭頭
//   h 頭  b 身體四肢  m 機台與椅子  w 出力的器材（線）  p 槓片（圓）  d 啞鈴  v 直握啞鈴  a 動作方向箭頭
const BENCH = 'm6,32,37,32;m12,32,12,43;m32,32,32,43;h9,25;b15,27,30,28,40,30,40,43';
const INCLINE = 'm9,20,24,37,35,37;m24,37,24,43;h12,13;b16,18,26,32,37,32,40,43';
const SEAT = 'm10,14,10,36,22,36;m16,36,16,43;m41,5,41,43';
const SIT = 'h16,9;b16,16,16,31,28,31,28,43';
const FRONT = 'h24,8;b24,15,24,29,18,43;b24,29,30,43';
const STAND = 'h18,8;b18,15,18,29,18,43';
const HINGE = 'h36,14;b31,18,16,22,23,33,19,43';
const SQUAT = 'h25,8;b22,15,14,29,28,31,24,43';
const POST = 'm42,43,42,4';
const HIP = 'm3,27,14,27;m8,27,8,43;h8,20;b13,24,27,26,38,27,37,43';
const BARTOP = 'w5,5,43,5';

const POSE = {
  bench: `${BENCH};b18,27,18,12;p18,11,8`,
  benchDb: `${BENCH};b18,27,18,12;d18,10`,
  benchSmith: `m4,43,4,3,44,3,44,43;m18,3,18,30;${BENCH};b18,27,18,14;p18,12,7;w9,12,27,12`,
  incline: `${INCLINE};b18,21,28,10;p29,9,7`,
  inclineDb: `${INCLINE};b18,21,28,11;d29,9`,
  flyDb: 'm17,32,31,32;m24,32,24,43;h24,24;b24,29,14,25,7,16;b24,29,34,25,41,16;d7,14;d41,14;a13,11,19,7;a35,11,29,7',
  chestPress: `${SEAT};${SIT};b16,20,34,20;w34,12,34,28;w34,12,41,8;a24,37,37,37`,
  chestPressUp: `${SEAT};${SIT};b16,20,30,11;w26,6,34,16;a29,31,37,23`,
  pecDeck: `${FRONT};b24,18,12,20,11,9;b24,18,36,20,37,9;w7,7,7,22;w41,7,41,22;a11,33,17,33;a37,33,31,33`,
  revDeck: `${FRONT};b24,18,7,18;b24,18,41,18;w7,12,7,24;w41,12,41,24;a13,33,6,33;a35,33,42,33`,
  cableFly: `m4,43,4,4;m44,43,44,4;${FRONT};b24,17,14,19,20,27;b24,17,34,19,28,27;c4,5,20,27;c44,5,28,27`,
  dips: 'm12,26,12,43;m36,26,36,43;w7,25,41,25;h25,7;b25,14,23,30,29,37,17,41;b25,15,16,18,22,25;a43,19,43,8',
  deadlift: 'h33,10;b29,16,16,25,25,32,20,43;b28,17,29,34;p29,35,8',
  rdl: 'h38,16;b33,19,15,18,20,31,18,43;b31,19,30,32;p30,33,7',
  rdlDb: 'h38,16;b33,19,15,18,20,31,18,43;b31,19,30,32;d30,35',
  row: `${HINGE};b30,18,22,13,28,27;p29,28,7;a42,38,42,27`,
  rowDb: 'm22,31,44,31;m40,31,40,43;h39,13;b34,17,15,20,14,43;b15,20,25,30;b33,18,35,30;b30,18,22,11,22,25;d22,27',
  tbar: `${HINGE};b30,18,22,14,28,27;m37,43,47,43;w43,41,27,27;p28,28,6`,
  pulldown: 'm42,43,42,4,22,4;c22,4,22,10;w13,13,22,10,31,13;h22,18;b22,24,22,35,34,35,34,43;b22,25,12,22,14,13;b22,25,32,22,30,13;m14,39,28,39',
  armPulldown: `${POST};${STAND};b18,17,34,28;c42,5,34,28;w31,32,37,24;q30,8,40,16,39,33`,
  rowCable: 'm43,43,43,10;m6,38,24,38;h16,12;b16,19,16,33,27,30,36,37;m38,30,38,43;b16,21,10,28,24,26;c43,24,24,26;w24,21,24,31',
  rowMachine: `!${SEAT};${SIT};m25,15,25,29;b16,19,6,25,19,24,31,22;w31,16,31,28;w31,16,41,12;a38,37,25,37`,
  pullup: `${BARTOP};h24,13;b24,20,24,32,20,42;b24,32,28,42;b24,20,14,17,13,5;b24,20,34,17,35,5`,
  backExt: 'm20,28,32,28;m27,28,27,43;m18,43,44,43;w37,29,43,25;h8,32;b13,28,27,21,41,39;b16,27,18,34;q6,23,6,12,17,10',
  ohp: `h24,17;b24,24,24,33,19,43;b24,33,29,43;b24,24,14,21,14,8;b24,24,34,21,34,8;w4,8,44,8;w8,3,8,13;w40,3,40,13`,
  ohpDb: `h24,15;b24,22,24,32,19,43;b24,32,29,43;b24,22,13,19,13,9;b24,22,35,19,35,9;d13,7;d35,7`,
  ohpMachine: `m41,43,41,8;m10,18,10,37,22,37;m16,37,16,43;h16,15;b16,21,16,32,28,32,28,43;b16,23,25,19,25,9;w20,8,41,8`,
  lateral: `${FRONT};b24,17,8,17;b24,17,40,17;d7,17;d41,17;a7,33,7,24;a41,33,41,24`,
  lateralCable: `m5,43,5,30;${FRONT};b24,17,41,17;b24,17,17,28;c5,40,41,17;a41,33,41,24`,
  lateralMachine: 'm15,34,33,34;m24,34,24,43;m24,3,24,14;h24,9;b24,16,24,30,14,33,14,43;b24,30,34,33,34,43;b24,18,7,18;b24,18,41,18;w5,23,15,23;w33,23,43,23;a5,37,5,28;a43,37,43,28',
  frontRaise: `${STAND};b18,17,34,17;d36,17;a36,34,36,25`,
  rearFly: `${HINGE};b28,19,24,7;b28,19,32,30;d24,5;d32,32;a10,16,15,8`,
  facePull: `${POST};h16,11;b16,18,16,30,10,43;b16,30,22,43;b16,18,8,12,25,12;c42,12,25,12;w25,7,25,17;a37,24,28,24`,
  shrug: `${FRONT};b24,16,15,18,14,30;b24,16,33,18,34,30;d14,32;d34,32;a5,21,5,11;a43,21,43,11`,
  squat: `${SQUAT};b21,17,28,20,22,14;p20,15,8`,
  squatSmith: `m4,43,4,3,44,3,44,43;m20,3,20,30;${SQUAT};b21,17,28,20,22,14;p20,15,7;w10,15,30,15`,
  goblet: `${SQUAT};b21,17,24,25,31,20;v33,19`,
  hack: 'm8,6,22,38;m22,38,22,43;m31,43,43,35;h17,7;b16,13,21,28,33,24,37,38;w9,14,18,11;p8,16,5;a42,24,38,14',
  legPress: 'm5,20,13,38,26,38;m16,38,16,43;h10,15;b14,21,21,33,25,19,36,17;w32,7,41,24;p42,10,5;a31,38,41,32',
  legExt: 'm9,14,12,34,26,34;m18,34,18,43;h15,8;b15,15,18,30,29,30,41,22;p37,29,3;a31,42,41,34',
  legCurlSeat: 'm9,14,12,34,26,34;m18,34,18,43;h15,8;b15,15,18,30,30,30,28,42;p33,41,3;a43,29,39,40',
  legCurlLie: 'm5,33,34,33;m18,33,18,43;h7,25;b14,28,34,28,31,13;b15,29,13,40;p34,10,3.5;q45,27,45,14,39,8',
  lunge: 'h24,7;b24,14,24,27,35,30,35,43;b24,27,18,38,7,42;b24,16,20,27;d20,30',
  bulgarian: 'm3,32,13,32;m8,32,8,43;h27,7;b27,14,26,27,37,30,36,43;b26,27,20,38,9,30;b27,16,23,26;d23,29',
  calf: 'm22,43,38,43;w16,13,32,13;h24,6;b24,14,24,28,24,37,31,40;a10,38,10,25',
  calfSeat: 'm8,35,22,35;m14,35,14,43;m28,43,40,43;h16,9;b16,16,16,31,31,29,30,39,35,41;w25,23,35,23;p38,22,5;a43,42,43,32',
  thrust: `${HIP};p27,19,8`,
  thrustMachine: `${HIP};w20,20,34,20;w34,20,44,9;m44,43,44,9;a27,43,27,33`,
  abduct: 'm15,33,33,33;m24,33,24,43;h24,8;b24,15,24,29,11,31,10,42;b24,29,37,31,38,42;w5,27,7,36;w43,27,41,36;a14,21,5,21;a34,21,43,21',
  adduct: 'm15,33,33,33;m24,33,24,43;h24,8;b24,15,24,29,13,31,12,42;b24,29,35,31,36,42;w17,36,16,42;w31,36,32,42;a5,21,14,21;a43,21,34,21',
  kickback: `${POST};h32,9;b29,16,20,25,23,43;b20,25,6,31;b28,18,41,20;c42,40,6,31;a11,43,5,37`,
  curl: `${STAND};b18,17,19,27,30,19;p32,17,7;a40,38,40,28`,
  curlDb: `${STAND};b18,17,19,27,30,19;d32,17;a36,38,36,28`,
  hammer: `${STAND};b18,17,19,27,30,21;v32,18;a36,40,36,31`,
  curlCable: `${POST};${STAND};b18,17,19,27,30,19;c42,41,30,19;p42,41,3;w27,15,33,22;a36,16,36,5`,
  preacher: 'm8,37,20,37;m14,37,14,43;m23,20,33,32,33,43;h15,9;b15,16,15,33,26,34,26,43;b16,18,30,27,37,15;p39,13,5',
  pushdown: `m42,43,42,4,31,4;${STAND};b18,17,17,26,31,29;c31,4,31,29;w26,29,36,29;a37,24,37,36`,
  overheadCable: 'm5,43,5,14;h26,16;b26,23,26,32,20,43;b26,32,33,43;b26,23,33,9,19,7;c5,18,19,7;a31,3,41,6',
  overheadDb: 'h26,16;b26,23,26,32,20,43;b26,32,32,43;b26,23,31,7,16,11;v14,13;a7,21,7,10',
  skull: `${BENCH};b18,27,23,13,10,12;p9,11,6;a28,17,33,9`,
  dipMachine: `${SEAT};${SIT};b16,19,9,26,27,24;w21,24,33,24;w33,24,41,14;a34,29,34,39`,
  crunchMachine: 'm7,14,9,36,24,36;m16,36,16,43;m43,43,43,8;h29,17;b15,32,14,23,23,20;b15,32,30,32,30,43;w29,24,34,30;w34,30,43,22;q24,5,37,4,39,15',
  crunchCable: `${POST};h30,26;b17,42,15,32,16,22,25,19;b17,42,5,42;b25,19,34,17;c42,5,34,17;q38,24,38,34,28,38`,
  legRaise: `${BARTOP};h17,14;b19,20,19,31,37,29;b19,20,20,5;a40,43,43,34`,
  rotary: 'm15,36,33,36;m24,36,24,43;h24,8;b24,15,24,32,14,34,13,43;b24,32,34,34,35,43;b24,18,15,24,17,16;b24,18,33,24,31,16;w16,12,16,20;w32,12,32,20;q11,8,1,18,10,28;q37,28,47,18,38,8',
  twist: 'h12,12;b15,19,21,36,33,28,43,34;b16,21,27,23;d30,23;Q22,12,33,6,42,16',
  benchClose: 'm14,35,34,35;m24,35,24,43;w5,8,43,8;w8,2,8,14;w40,2,40,14;h24,21;b14,29,34,29;b14,29,16,20,21,9;b34,29,32,20,27,9;a4,25,12,25;a44,25,36,25',
  curlEz: `${STAND};b18,17,19,27,29,19;w22,14,27,20,31,16,35,22,40,17;a38,38,38,28`,
  pushup: 'm3,43,45,43;h40,17;b34,21,20,29,6,39;b34,22,34,40;a26,20,26,9',
  crunchFloor: 'm3,43,45,43;h14,23;b18,29,27,38,35,26,41,40;b18,29,17,21;q6,30,4,16,15,11',
  pullupAssist: `${BARTOP};h24,13;b24,20,24,31,19,37;b24,31,29,37;b24,20,14,17,13,5;b24,20,34,17,35,5;w14,41,34,41;m43,43,43,8;a8,40,8,28`,
  pulldownPlate: 'm42,43,42,8;w14,11,42,8;p38,9,6;h22,18;b22,24,22,35,34,35,34,43;b22,25,12,22,14,12;b22,25,32,22,28,11;m14,39,28,39',
  rowPlate: `!m10,14,10,36,22,36;m16,36,16,43;m41,24,41,43;${SIT};m25,15,25,29;b16,19,6,25,19,24,31,22;w31,16,31,28;w31,22,41,24;p40,23,7`,
  // 自訂項目用：直接畫器材
  gearBar: 'w3,24,45,24;w10,12,10,36;w38,12,38,36;w15,16,15,32;w33,16,33,32',
  gearDb: 'w14,24,34,24;w9,17,9,31;w14,14,14,34;w34,14,34,34;w39,17,39,31',
  gearCable: 'm38,43,38,5,18,5;c18,5,18,26;w10,34,18,26,26,34,10,34',
  gearMachine: 'm8,43,8,5,40,5,40,43;c24,5,24,17;w15,20,33,20;w15,27,33,27;w15,34,33,34',
  gearBody: `${FRONT};b24,17,13,25;b24,17,35,25`,
};

export const PARTS = ['胸', '背', '肩', '腿', '臀', '手臂', '核心'];
export const GEARS = ['槓鈴', '啞鈴', '機械', '滑輪', '自體重'];
const GEAR_POSE = { 機械: 'gearMachine', 槓鈴: 'gearBar', 啞鈴: 'gearDb', 滑輪: 'gearCable', 自體重: 'gearBody' };

// [名稱, 部位, 器材, 圖示, 預設重量, 別名]。啞鈴重量為單手。
const ROWS = [
  ['槓鈴臥推', '胸', '槓鈴', 'bench', 40, '平板臥推 bench press'],
  ['上斜槓鈴臥推', '胸', '槓鈴', 'incline', 30, 'incline bench press'],
  ['史密斯臥推', '胸', '機械', 'benchSmith', 30, 'smith bench press'],
  ['啞鈴臥推', '胸', '啞鈴', 'benchDb', 12, 'dumbbell bench press'],
  ['上斜啞鈴臥推', '胸', '啞鈴', 'inclineDb', 10, 'incline dumbbell press'],
  ['啞鈴飛鳥', '胸', '啞鈴', 'flyDb', 6, 'dumbbell fly'],
  ['坐姿胸推機', '胸', '機械', 'chestPress', 25, '推胸機 chest press'],
  ['上斜胸推機', '胸', '機械', 'chestPressUp', 20, 'incline chest press'],
  ['蝴蝶機夾胸', '胸', '機械', 'pecDeck', 25, '夾胸機 pec deck fly'],
  ['滑輪夾胸', '胸', '滑輪', 'cableFly', 10, '龍門架 纜繩 cable crossover fly'],
  ['雙槓撐體', '胸', '自體重', 'dips', 0, 'dips 臂屈伸'],
  ['伏地挺身', '胸', '自體重', 'pushup', 0, 'push up'],
  ['滑輪下拉', '背', '滑輪', 'pulldown', 30, '高位下拉 滑輪下拉機 lat pulldown'],
  ['滑輪坐姿划船', '背', '滑輪', 'rowCable', 30, '坐姿划船 seated cable row'],
  ['坐姿划船機', '背', '機械', 'rowMachine', 30, 'seated row machine'],
  ['滑輪直臂下壓', '背', '滑輪', 'armPulldown', 15, 'straight arm pulldown'],
  ['槓鈴划船', '背', '槓鈴', 'row', 40, 'barbell row'],
  ['T 槓划船', '背', '機械', 'tbar', 20, 't-bar row T槓'],
  ['單臂啞鈴划船', '背', '啞鈴', 'rowDb', 14, '啞鈴划船 dumbbell row'],
  ['硬舉', '背', '槓鈴', 'deadlift', 60, '槓鈴硬舉 deadlift'],
  ['引體向上', '背', '自體重', 'pullup', 0, 'pull up'],
  ['輔助引體向上機', '背', '機械', 'pullupAssist', 30, 'assisted pull up 助力'],
  ['掛片式下拉機', '背', '機械', 'pulldownPlate', 30, '分動 hammer plate loaded pulldown'],
  ['掛片式划船機', '背', '機械', 'rowPlate', 30, '分動 hammer plate loaded row'],
  ['背部伸展', '背', '自體重', 'backExt', 0, '羅馬椅 back extension 挺背'],
  ['槓鈴肩推', '肩', '槓鈴', 'ohp', 25, 'overhead press'],
  ['啞鈴肩推', '肩', '啞鈴', 'ohpDb', 8, 'dumbbell shoulder press'],
  ['坐姿肩推機', '肩', '機械', 'ohpMachine', 20, 'shoulder press machine 推肩'],
  ['啞鈴側平舉', '肩', '啞鈴', 'lateral', 5, 'lateral raise'],
  ['滑輪側平舉', '肩', '滑輪', 'lateralCable', 5, 'cable lateral raise'],
  ['側平舉機', '肩', '機械', 'lateralMachine', 15, 'lateral raise machine'],
  ['啞鈴前平舉', '肩', '啞鈴', 'frontRaise', 5, 'front raise'],
  ['啞鈴反向飛鳥', '肩', '啞鈴', 'rearFly', 5, '俯身側平舉 rear delt fly'],
  ['反向蝴蝶機', '肩', '機械', 'revDeck', 20, '後三角 reverse pec deck'],
  ['滑輪臉拉', '肩', '滑輪', 'facePull', 15, '面拉 face pull'],
  ['啞鈴聳肩', '肩', '啞鈴', 'shrug', 16, 'shrug 斜方肌'],
  ['槓鈴深蹲', '腿', '槓鈴', 'squat', 40, 'back squat'],
  ['史密斯深蹲', '腿', '機械', 'squatSmith', 30, 'smith squat'],
  ['哈克深蹲機', '腿', '機械', 'hack', 40, 'hack squat'],
  ['腿推機', '腿', '機械', 'legPress', 80, '腿部推蹬 leg press'],
  ['腿伸屈機', '腿', '機械', 'legExt', 30, '腿部伸展 股四頭 leg extension'],
  ['坐姿腿彎舉機', '腿', '機械', 'legCurlSeat', 30, '腿後勾 seated leg curl'],
  ['俯臥腿彎舉機', '腿', '機械', 'legCurlLie', 25, '腿後勾 lying leg curl'],
  ['啞鈴高腳杯深蹲', '腿', '啞鈴', 'goblet', 16, 'goblet squat'],
  ['啞鈴弓箭步', '腿', '啞鈴', 'lunge', 8, 'lunge 弓步蹲'],
  ['保加利亞分腿蹲', '腿', '啞鈴', 'bulgarian', 8, 'bulgarian split squat'],
  ['站姿提踵機', '腿', '機械', 'calf', 40, '小腿 standing calf raise'],
  ['坐姿提踵機', '腿', '機械', 'calfSeat', 25, '小腿 seated calf raise'],
  ['槓鈴臀推', '臀', '槓鈴', 'thrust', 40, 'hip thrust'],
  ['臀推機', '臀', '機械', 'thrustMachine', 40, 'hip thrust machine 橋式'],
  ['槓鈴羅馬尼亞硬舉', '臀', '槓鈴', 'rdl', 40, 'RDL romanian deadlift'],
  ['啞鈴羅馬尼亞硬舉', '臀', '啞鈴', 'rdlDb', 14, 'RDL romanian deadlift'],
  ['髖外展機', '臀', '機械', 'abduct', 35, '臀外側 hip abduction'],
  ['髖內收機', '臀', '機械', 'adduct', 35, '大腿內側 hip adduction'],
  ['滑輪後踢', '臀', '滑輪', 'kickback', 10, 'cable kickback'],
  ['槓鈴彎舉', '手臂', '槓鈴', 'curl', 20, '二頭 barbell curl'],
  ['W 槓彎舉', '手臂', '槓鈴', 'curlEz', 15, 'EZ bar curl 二頭 W槓 曲槓'],
  ['啞鈴彎舉', '手臂', '啞鈴', 'curlDb', 8, '二頭 dumbbell curl'],
  ['啞鈴錘式彎舉', '手臂', '啞鈴', 'hammer', 8, '二頭 hammer curl'],
  ['滑輪彎舉', '手臂', '滑輪', 'curlCable', 15, '二頭 cable curl'],
  ['牧師椅彎舉機', '手臂', '機械', 'preacher', 15, '二頭 preacher curl'],
  ['滑輪三頭下壓', '手臂', '滑輪', 'pushdown', 15, '三頭 triceps pushdown'],
  ['滑輪過頭三頭伸展', '手臂', '滑輪', 'overheadCable', 12, '三頭 繩索 overhead extension'],
  ['啞鈴過頭三頭伸展', '手臂', '啞鈴', 'overheadDb', 10, '三頭 overhead extension'],
  ['窄握槓鈴臥推', '手臂', '槓鈴', 'benchClose', 30, '三頭 close grip bench press'],
  ['仰臥三頭伸展', '手臂', '槓鈴', 'skull', 20, '三頭 skull crusher'],
  ['三頭下壓機', '手臂', '機械', 'dipMachine', 25, '三頭 triceps press machine'],
  ['坐姿捲腹機', '核心', '機械', 'crunchMachine', 25, '腹肌 ab crunch machine'],
  ['滑輪跪姿捲腹', '核心', '滑輪', 'crunchCable', 20, '腹肌 cable crunch'],
  ['旋轉軀幹機', '核心', '機械', 'rotary', 20, '側腹 轉體 rotary torso'],
  ['捲腹', '核心', '自體重', 'crunchFloor', 0, '腹肌 仰臥起坐 crunch'],
  ['懸吊抬腿', '核心', '自體重', 'legRaise', 0, '腹肌 hanging leg raise'],
  ['啞鈴俄羅斯轉體', '核心', '啞鈴', 'twist', 6, '側腹 russian twist'],
];
export const CATALOG = ROWS.map(([name, part, gear, pose, w, also]) => ({ name, part, gear, pose, w, also, assist: pose === 'pullupAssist', bar: gear === '槓鈴' && !['curlEz', 'skull'].includes(pose) ? 20 : 0 }));

const byName = new Map(CATALOG.map(x => [x.name, x]));
// 舊版內建過的名稱
byName.set('坐姿划船', byName.get('滑輪坐姿划船'));
byName.set('啞鈴划船', byName.get('單臂啞鈴划船'));

// 項目本身有存就用存的，舊資料則由名稱推得
export function metaOf(ex) {
  const cat = byName.get(ex?.cat) ?? byName.get(ex?.name);
  const part = PARTS.includes(ex?.part) ? ex.part : cat?.part ?? '其他';
  const gear = GEARS.includes(ex?.gear) ? ex.gear : cat?.gear ?? (ex?.bar ? '槓鈴' : '機械');
  return { cat: cat?.name ?? null, part, gear, pose: cat && gear === cat.gear ? cat.pose : GEAR_POSE[gear] };
}

export function search(text) {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  return CATALOG.filter(x => words.every(q => `${x.name} ${x.part} ${x.gear} ${x.also}`.toLowerCase().includes(q)));
}

const line = (cls, n) => `<polyline class="${cls}" points="${n.join(' ')}"/>`;
const draw = {
  h: ([x, y]) => `<circle class="fh" cx="${x}" cy="${y}" r="4.6"/>`,
  b: n => line('fb', n), m: n => line('fm', n), w: n => line('fw', n), c: n => line('fc', n),
  p: ([x, y, r]) => `<circle class="fp" cx="${x}" cy="${y}" r="${r}"/>${r > 4 ? `<circle class="fo" cx="${x}" cy="${y}" r="1.6"/>` : ''}`,
  d: ([x, y]) => `<path class="fd" d="M${x - 6} ${y - 4}h4v2.5h4v-2.5h4v8h-4v-2.5h-4v2.5h-4z"/>`,
  v: ([x, y]) => `<path class="fd" d="M${x - 4} ${y - 6}h8v4h-2.5v4h2.5v4h-8v-4h2.5v-4h-2.5z"/>`,
  a: ([x1, y1, x2, y2]) => {
    const t = Math.atan2(y2 - y1, x2 - x1), p = k => `${(x2 - 4 * Math.cos(t + k)).toFixed(1)},${(y2 - 4 * Math.sin(t + k)).toFixed(1)}`;
    return line('fa', [x1, y1, x2, y2]) + line('fa', [p(0.7), x2, y2, p(-0.7)]);
  },
};
const curve = (n, both) => {
  const [x1, y1, cx, cy, x2, y2] = n;
  const tip = (x, y) => { const t = Math.atan2(y - cy, x - cx), p = k => `${(x - 4 * Math.cos(t + k)).toFixed(1)},${(y - 4 * Math.sin(t + k)).toFixed(1)}`; return line('fa', [p(0.7), x, y, p(-0.7)]); };
  return `<path class="fa" d="M${x1} ${y1}Q${cx} ${cy} ${x2} ${y2}"/>${tip(x2, y2)}${both ? tip(x1, y1) : ''}`;
};
draw.q = n => curve(n); draw.Q = n => curve(n, true);
const paint = text => (text[0] === '!' ? `<g transform="matrix(-1 0 0 1 48 0)">${paint(text.slice(1))}</g>`
  : text.split(';').map(s => draw[s[0]](s.slice(1).split(',').map(Number))).join(''));
const cache = {};
export const icon = pose => cache[pose] ??= `<svg class="icon" viewBox="0 0 48 48" aria-hidden="true">${paint(POSE[pose])}</svg>`;
