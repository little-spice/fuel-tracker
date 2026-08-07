const storage = require('../../utils/storage')

Page({
  data: {
    isLoggedIn: false,
    avatarUrl: '',
    nickName: '',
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
    const gradeIndex = profile.defaultFuelGrade
      ? this.data.fuelGrades.indexOf(profile.defaultFuelGrade)
      : -1
    this.setData({
      isLoggedIn: !!profile.nickName,
      avatarUrl: profile.avatarUrl || '',
      nickName: profile.nickName || '',
      profile: {
        carModel: profile.carModel || '',
        region: profile.region || '',
        defaultFuelGrade: profile.defaultFuelGrade || ''
      },
      gradeIndex: gradeIndex >= 0 ? gradeIndex : -1
    })
  },
  onLogin() {
    wx.getUserProfile({
      desc: '用于展示用户信息',
      success: (res) => {
        const userInfo = res.userInfo
        const profile = storage.getUserProfile()
        profile.avatarUrl = userInfo.avatarUrl
        profile.nickName = userInfo.nickName
        storage.saveUserProfile(profile)
        this.loadProfile()
        wx.showToast({ title: '登录成功', icon: 'success' })
      },
      fail: () => {
        wx.showToast({ title: '需要授权才能登录', icon: 'none' })
      }
    })
  },
  onCarModelInput(e) {
    const profile = storage.getUserProfile()
    profile.carModel = e.detail.value
    storage.saveUserProfile(profile)
    this.setData({ 'profile.carModel': e.detail.value })
  },
  onRegionInput(e) {
    const profile = storage.getUserProfile()
    profile.region = e.detail.value
    storage.saveUserProfile(profile)
    this.setData({ 'profile.region': e.detail.value })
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
  onApiIdInput(e) {
    const profile = storage.getUserProfile()
    profile.apiId = e.detail.value
    storage.saveUserProfile(profile)
    this.setData({ 'profile.apiId': e.detail.value })
  },
  onApiKeyInput(e) {
    const profile = storage.getUserProfile()
    profile.apiKey = e.detail.value
    storage.saveUserProfile(profile)
    this.setData({ 'profile.apiKey': e.detail.value })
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
  }
})
