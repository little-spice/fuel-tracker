App({
  onLaunch() {
    const records = wx.getStorageSync('fuel_records') || []
    this.globalData.records = records
  },
  globalData: {
    records: []
  }
})
