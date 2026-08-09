const storage = require('../../utils/storage')

Page({
  data: {
    records: [],
    totalAmount: '0',
    totalMileage: 0
  },
  onShow() {
    this.loadRecords()
    this.syncCloud()
  },
  async syncCloud() {
    const result = await storage.syncFromCloud()
    if (result.records > 0) {
      this.loadRecords()
    }
  },
  loadRecords() {
    const records = storage.getAll()
    // 按日期倒序排列
    records.sort((a, b) => (b.date || '').localeCompare(a.date || ''))

    // 计算里程间隔（基于日期正序）
    const ascRecords = [...records].reverse()  // 日期从早到晚
    let prevMileage = 0
    const intervalMap = {}
    for (let i = 0; i < ascRecords.length; i++) {
      const r = ascRecords[i]
      if (r.mileage > 0) {
        if (prevMileage > 0 && r.mileage > prevMileage) {
          intervalMap[r.id] = r.mileage - prevMileage
        }
        prevMileage = r.mileage
      }
    }
    // 将间隔挂到每条记录上
    records.forEach(r => {
      r._interval = intervalMap[r.id] || 0
    })

    const totalAmount = records.reduce((s, r) => s + Number(r.amount), 0).toFixed(0)
    // 总里程取最近一条
    const totalMileage = records.length ? (records[0].mileage || 0) : 0
    this.setData({ records, totalAmount, totalMileage })
  },
  onTapRecord(e) {
    const id = e.currentTarget.dataset.id
    wx.navigateTo({ url: '/pages/add/add?id=' + id })
  },
  onDelete(e) {
    const id = e.currentTarget.dataset.id
    wx.showModal({
      title: '确认删除',
      content: '删除后不可恢复',
      confirmColor: '#e94560',
      success: res => {
        if (res.confirm) {
          storage.remove(id)
          this.loadRecords()
        }
      }
    })
  },
  onAdd() {
    wx.navigateTo({ url: '/pages/add/add' })
  }
})
