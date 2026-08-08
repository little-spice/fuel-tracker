const config = require('./config')

App({
  onLaunch() {
    this.initCloud()
  },
  initCloud() {
    if (!config.cloudEnvId) {
      console.warn('未配置云开发环境 ID，跳过云同步')
      return
    }
    if (!wx.cloud) {
      console.warn('当前基础库不支持云开发')
      return
    }
    wx.cloud.init({
      env: config.cloudEnvId,
      traceUser: true
    })
    this.globalData.cloudReady = true
  },
  globalData: {
    cloudReady: false,
    openid: ''
  }
})
