const storage = require('../../utils/storage')
const carData = require('../../utils/carData')
const cloudSync = require('../../utils/cloudSync')
const { FILE_NAME, exportRecords, exportRecordsSync, clearExportedRecords } = require('../../utils/exportRecords')

function getPlatform() {
  const { platform } = typeof wx.getDeviceInfo === 'function' ? wx.getDeviceInfo() : wx.getSystemInfoSync()
  return platform
}

function isDesktop(platform) {
  return platform === 'mac' || platform === 'windows'
}

function isCancelled(error) {
  return error && /cancel/i.test(error.errMsg || '')
}

function openRecordsPreview(filePath) {
  return new Promise((resolve, reject) => {
    wx.openDocument({ filePath, fileType: 'xlsx', showMenu: true, success: resolve, fail: reject })
  })
}

function openSharePreview(filePath) {
  wx.showToast({ title: '请在预览右上角转发', icon: 'none' })
  return openRecordsPreview(filePath)
}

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
    gradeIndex: -1,
    carData: carData,
    carColumns: [carData.map(b => b.brand), []],
    carPickerIndex: [0, 0],
    showShareRecords: false,
    exportingRecords: false,
    showFeedback: false,
    feedbackText: '',
    canSubmit: false
  },
  onShow() {
    const platform = getPlatform()
    this.setData({
      showShareRecords: !isDesktop(platform) && platform !== 'devtools'
    })
    this.loadProfile()
  },
  loadProfile() {
    const profile = storage.getUserProfile()
    const regionFull = profile.regionFull || profile.region || ''
    const gradeIndex = profile.defaultFuelGrade
      ? this.data.fuelGrades.indexOf(profile.defaultFuelGrade)
      : -1

    // 初始化车型选择器，匹配已保存的车型
    let carPickerIndex = [0, 0]
    let carColumns = [carData.map(b => b.brand), carData[0].models]
    if (profile.carModel) {
      for (let i = 0; i < carData.length; i++) {
        const mIdx = carData[i].models.indexOf(profile.carModel)
        if (mIdx >= 0) {
          carPickerIndex = [i, mIdx]
          carColumns[1] = carData[i].models
          break
        }
      }
    }

    this.setData({
      avatarUrl: profile.avatarUrl || '',
      nickName: profile.nickName || '',
      regionDisplay: regionFull,
      profile: {
        carModel: profile.carModel || '',
        region: profile.region || '',
        defaultFuelGrade: profile.defaultFuelGrade || ''
      },
      gradeIndex: gradeIndex >= 0 ? gradeIndex : -1,
      carPickerIndex: carPickerIndex,
      carColumns: carColumns
    })
  },
  onNickNameInput(e) {
    const profile = storage.getUserProfile()
    profile.nickName = e.detail.value
    storage.saveUserProfile(profile)
    this.setData({ nickName: e.detail.value })
  },
  onCarColumnChange(e) {
    // 滑动第一列品牌时，更新第二列车型列表
    const column = e.detail.column
    const value = e.detail.value
    if (column === 0) {
      const models = carData[value].models
      this.setData({
        carColumns: [this.data.carColumns[0], models]
      })
    }
  },
  onCarModelChange(e) {
    const brandIdx = e.detail.value[0]
    const modelIdx = e.detail.value[1]
    const brand = carData[brandIdx].brand
    const model = carData[brandIdx].models[modelIdx]

    // 选了「自定义」时弹出输入框
    if (model === '自定义') {
      wx.showModal({
        title: '输入车辆型号',
        editable: true,
        placeholderText: '如：卡罗拉 2023款',
        success: (res) => {
          if (res.confirm && res.content) {
            const customModel = res.content.trim()
            this.saveCarModel(brand + ' ' + customModel)
          }
        }
      })
      return
    }

    const fullModel = brand + ' ' + model
    this.saveCarModel(fullModel)
  },
  saveCarModel(fullModel) {
    const profile = storage.getUserProfile()
    profile.carModel = fullModel
    storage.saveUserProfile(profile)
    this.setData({ 'profile.carModel': fullModel })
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
  async runRecordsExport(action) {
    if (this.data.exportingRecords) return
    const records = storage.getAll()
    if (!records.length) {
      wx.showToast({ title: '暂无可导出的加油记录', icon: 'none' })
      return
    }

    this.setData({ exportingRecords: true })
    try {
      await action(records)
    } catch (error) {
      if (isCancelled(error)) return
      console.warn('导出加油记录失败:', error)
      wx.showToast({ title: '导出失败，请重试', icon: 'none' })
    } finally {
      this.setData({ exportingRecords: false })
    }
  },
  onExportRecords() {
    return this.runRecordsExport(async records => {
      let saveToDisk = false
      if (isDesktop(getPlatform()) && typeof wx.saveFileToDisk === 'function') {
        const { tapIndex } = await new Promise((resolve, reject) => {
          wx.showActionSheet({ itemList: ['另存为…', '预览 Excel'], success: resolve, fail: reject })
        })
        saveToDisk = tapIndex === 0
      }
      const filePath = await exportRecords(records)
      if (saveToDisk) {
        await new Promise((resolve, reject) => {
          wx.saveFileToDisk({ filePath, success: resolve, fail: reject })
        })
        wx.showToast({ title: '已保存 Excel', icon: 'success' })
      } else {
        await openRecordsPreview(filePath)
      }
    })
  },
  onShareRecords() {
    return this.runRecordsExport(records => {
      if (typeof wx.shareFileMessage !== 'function') {
        return exportRecords(records).then(openSharePreview)
      }
      // Keep the file write and share call inside the original tap event.
      const filePath = exportRecordsSync(records)
      return new Promise((resolve, reject) => {
        wx.shareFileMessage({ filePath, fileName: FILE_NAME, success: resolve, fail: reject })
      }).catch(error => {
        if (isCancelled(error)) return
        console.warn('直接转发 Excel 失败，改用文件预览:', error)
        return openSharePreview(filePath)
      })
    })
  },
  onClearProfile() {
    if (this.data.exportingRecords) return
    wx.showActionSheet({
      itemList: ['仅清除个人资料', '清除全部数据（资料+加油记录）'],
      success: (res) => {
        if (res.tapIndex === 0) {
          storage.saveUserProfile({})
          this.loadProfile()
          wx.showToast({ title: '资料已清除', icon: 'none' })
        } else if (res.tapIndex === 1) {
          wx.showModal({
            title: '确认全部清除',
            content: '将删除所有加油记录和云端数据，不可恢复。确定继续？',
            confirmText: '确认删除',
            cancelText: '取消',
            confirmColor: '#e94560',
            success: (modalRes) => {
              if (modalRes.confirm) {
                storage.clearAll()
                clearExportedRecords()
                this.loadProfile()
                wx.showToast({ title: '已全部清除', icon: 'none' })
              }
            }
          })
        }
        // tapIndex 不匹配或点蒙层取消，什么都不做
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
        + '可通过本页面底部「清除个人信息」管理您的数据。',
      showCancel: false,
      confirmText: '我知道了',
      confirmColor: '#1a1a2e'
    })
  },
  onToggleFeedback() {
    this.setData({ showFeedback: !this.data.showFeedback, feedbackText: '' })
  },
  onFeedbackInput(e) {
    const val = e.detail.value
    this.setData({
      feedbackText: val,
      canSubmit: val.trim().length > 0
    })
  },
  async onSubmitFeedback() {
    const text = this.data.feedbackText.trim()
    if (!text) return

    const app = getApp()
    if (!app.globalData.cloudReady) {
      wx.showToast({ title: '云环境未就绪，请重试', icon: 'none' })
      return
    }

    wx.showLoading({ title: '提交中…' })
    const result = await cloudSync.pushFeedback(text)
    wx.hideLoading()
    if (result === true) {
      wx.showToast({ title: '感谢反馈！', icon: 'success' })
      this.setData({ showFeedback: false, feedbackText: '', canSubmit: false })
    } else if (result && result.error) {
      wx.showToast({ title: result.error, icon: 'none', duration: 2500 })
    } else {
      wx.showToast({ title: '提交失败，请先在云开发控制台创建 feedback 集合', icon: 'none', duration: 3000 })
    }
  },
  onShareAppMessage() {
    return {
      title: '加油记录 · 记录每一笔油费',
      path: '/pages/mine/mine'
    }
  }
})
