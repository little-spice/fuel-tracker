/**
 * 车型数据 — 品牌 + 车型级联选择（2025-2026 年款）
 */
const carData = [
  {
    brand: '大众',
    models: ['朗逸', '速腾', '迈腾', '帕萨特', '高尔夫', '途观L', '探岳', '宝来', '途昂', '凌渡', 'ID.4', 'ID.3']
  },
  {
    brand: '丰田',
    models: ['卡罗拉', '凯美瑞', 'RAV4荣放', '汉兰达', '亚洲龙', '威兰达', '雷凌', '锋兰达', '普拉多', '赛那', '皇冠陆放', '格瑞维亚']
  },
  {
    brand: '本田',
    models: ['思域', '雅阁', 'CR-V', '皓影', 'XR-V', '缤智', '飞度', '冠道', '型格', '奥德赛']
  },
  {
    brand: '日产',
    models: ['轩逸', '天籁', '逍客', '奇骏', '劲客', '途达', '骐达', '楼兰', 'ARIYA', '探陆']
  },
  {
    brand: '宝马',
    models: ['3系', '5系', 'X3', 'X5', 'X1', '7系', 'i3', 'iX3', '4系', '2系', 'i5', 'X7']
  },
  {
    brand: '奔驰',
    models: ['C级', 'E级', 'GLC', 'GLE', 'A级', 'S级', 'GLB', 'GLA', 'EQS', 'CLA', 'CLE', 'EQE']
  },
  {
    brand: '奥迪',
    models: ['A4L', 'A6L', 'Q5L', 'Q3', 'A3', 'Q7', 'Q6', 'A5', 'A7L', 'Q4 e-tron', 'Q5 e-tron']
  },
  {
    brand: '比亚迪',
    models: ['秦PLUS', '秦L', '宋PLUS', '宋L', '宋Pro', '汉', '唐', '海豚', '海鸥', '海狮07', '海豹', '海豹06', '元PLUS', '元UP', '驱逐舰05']
  },
  {
    brand: '吉利',
    models: ['星瑞', '星越L', '博越L', '帝豪', '缤越', '银河E5', '银河L7', '银河L6', '银河E8', '熊猫', '星愿']
  },
  {
    brand: '长城',
    models: ['哈弗H6', '坦克300', '哈弗大狗', '哈弗猛龙', '坦克500', '欧拉好猫', '魏牌蓝山', '哈弗H9', '哈弗M6', '炮', '坦克400']
  },
  {
    brand: '长安',
    models: ['CS75 PLUS', '逸动', 'UNI-V', 'CS55 PLUS', '深蓝SL03', '深蓝S7', '深蓝S05', '深蓝L07', 'UNI-K', 'Lumin', '启源A05', '启源A07']
  },
  {
    brand: '特斯拉',
    models: ['Model Y', 'Model 3', 'Model S', 'Model X']
  },
  {
    brand: '问界',
    models: ['M7', 'M9', 'M5', 'M8', 'R7']
  },
  {
    brand: '理想',
    models: ['L6', 'L7', 'L8', 'L9', 'MEGA']
  },
  {
    brand: '蔚来',
    models: ['ET5', 'ET5T', 'ET7', 'ES6', 'EC6', 'ES8', 'EC7', '乐道L60']
  },
  {
    brand: '小鹏',
    models: ['P7+', 'G6', 'G9', 'X9', 'MONA M03', 'P7', 'P5']
  },
  {
    brand: '小米',
    models: ['SU7', 'SU7 Ultra', 'YU7']
  },
  {
    brand: '零跑',
    models: ['C10', 'C11', 'C16', 'C01', 'T03', 'B10']
  },
  {
    brand: '极氪',
    models: ['001', '007', '009', 'X', '7X', 'MIX']
  },
  {
    brand: '领克',
    models: ['03', '06', '07', '08', '09', 'Z10', 'Z20']
  },
  {
    brand: '阿维塔',
    models: ['07', '11', '12', '06']
  },
  {
    brand: '智己',
    models: ['L6', 'LS6', 'L7', 'LS7']
  },
  {
    brand: '方程豹',
    models: ['豹5', '豹8', '钛3']
  },
  {
    brand: '腾势',
    models: ['D9', 'N7', 'N8', 'Z9 GT', 'Z9']
  },
  {
    brand: '仰望',
    models: ['U8', 'U9', 'U7']
  },
  {
    brand: '埃安',
    models: ['AION Y', 'AION S', 'AION V', 'AION LX', 'AION RT', 'AION UT']
  },
  {
    brand: '红旗',
    models: ['H5', 'H6', 'H9', 'HS5', 'HS7', 'E-QM5', 'E-HS9', '天工05', '天工08']
  },
  {
    brand: '现代',
    models: ['伊兰特', '途胜', 'ix35', '索纳塔', '库斯途', '胜达']
  },
  {
    brand: '别克',
    models: ['君威', '君越', '昂科威', 'GL8', '威朗', '昂科旗', '微蓝6', 'E5']
  },
  {
    brand: '福特',
    models: ['福克斯', '蒙迪欧', '锐界', '探险者', '锐际', '烈马']
  },
  {
    brand: '马自达',
    models: ['昂克赛拉', 'CX-5', 'CX-50', 'EZ-6', 'CX-30']
  },
  {
    brand: '奇瑞',
    models: ['瑞虎8', '艾瑞泽8', '瑞虎7', '瑞虎9', '风云A8', 'iCAR 03', 'iCAR V23', '星途揽月', 'QQ冰淇淋', '捷途旅行者']
  },
  {
    brand: '其他',
    models: ['自定义']
  }
]

module.exports = carData
