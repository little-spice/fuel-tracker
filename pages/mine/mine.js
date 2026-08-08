const storage = require('../../utils/storage')

Page({
  data: {
    avatarUrl: '',
    nickName: '',
    regionDisplay: '',
    profile: {
      carModel: '',
      region: '',
      defaultFuelGrade: ''
    },
    fuelGrades: ['92', '95', '98'],
    gradeIndex: -1
  },
  onShow() {
    this.loadProfile()
  },
  loadProfile() {
    const profile = storage.getUserProfile()
    const regionFull = profile.regionFull || profile.region || ''
    const gradeIndex = profile.defaultFuelGrade
      ? this.data.fuelGrades.indexOf(profile.defaultFuelGrade)
      : -1
    this.setData({
      avatarUrl: profile.avatarUrl || '',
      nickName: profile.nickName || '',
      regionDisplay: regionFull,
      profile: {
        carModel: profile.carModel || '',
        region: profile.region || '',
        defaultFuelGrade: profile.defaultFuelGrade || ''
      },
      gradeIndex: gradeIndex >= 0 ? gradeIndex : -1
    })
  },
  onNickNameInput(e) {
    const profile = storage.getUserProfile()
    profile.nickName = e.detail.value
    storage.saveUserProfile(profile)
    this.setData({ nickName: e.detail.value })
  },
  onCarModelInput(e) {
    const profile = storage.getUserProfile()
    profile.carModel = e.detail.value
    storage.saveUserProfile(profile)
    this.setData({ 'profile.carModel': e.detail.value })
  },
  onRegionChange(e) {
    const value = e.detail.value
    if (!value || value.length === 0) return

    const province = value[0].replace(/[省市]$/, '')
    const regionFull = value.join(' ')

    const profile = storage.getUserProfile()
    profile.region = province
    profile.regionFull = regionFull
    storage.saveUserProfile(profile)
    this.setData({
      'profile.region': province,
      regionDisplay: regionFull
    })
  },
  onGradeChange(e) {
    const idx = Number(e.detail.value)
    const profile = storage.getUserProfile()
    profile.defaultFuelGrade = this.data.fuelGrades[idx]
    storage.saveUserProfile(profile)
    this.setData({
      gradeIndex: idx,
      'profile.defaultFuelGrade': this.data.fuelGrades[idx]
    })
  },
  onClearProfile() {
    wx.showModal({
      title: '清除信息',
      content: '确定要清除所有个人信息吗？',
      confirmColor: '#e94560',
      success: (res) => {
        if (res.confirm) {
          storage.saveUserProfile({})
          this.loadProfile()
          wx.showToast({ title: '已清除', icon: 'none' })
        }
      }
    })
  },
  onShowPrivacy() {
    const app = getApp()
    wx.showModal({
      title: '隐私说明',
      content: '本小程序仅收集以下信息：\n'
        + '• 微信OpenID：用于识别用户身份，实现云端数据同步和跨设备数据恢复\n'
        + '• 车辆信息：车型号、用车地区、默认油号（非必填），仅用于加油记录便利填充\n'
        + '• 加油记录：日期、金额、里程、油号、油价等数据（由您主动录入）\n\n'
        + '所有数据存储于微信云开发数据库，仅您本人可访问。'
        + '我们不会将您的数据分享给任何第三方。\n\n'
        + '如您不再使用，可在本页面底部「清除个人信息」，'
        + '删除所有本地和云端数据。',
      showCancel: false,
      confirmText: '我知道了',
      confirmColor: '#1a1a2e'
    })
  }
})
