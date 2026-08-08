const storage = require('../../utils/storage')

Page({
  data: {
    records: [],
    totalAmount: '0',
    totalLiters: '0'
  },
  _synced: false,
  onShow() {
    this.loadRecords()
    if (!this._synced) {
      this._synced = true
      this.syncCloud()
    }
  },
  async syncCloud() {
    const result = await storage.syncFromCloud()
    if (result.records > 0) {
      this.loadRecords()
    }
  },
  loadRecords() {
    const records = storage.getAll()
    const totalAmount = records.reduce((s, r) => s + Number(r.amount), 0).toFixed(0)
    const priced = records.filter(r => Number(r.price) > 0)
    const totalLiters = priced.reduce((s, r) => s + Number(r.liters), 0).toFixed(1)
    this.setData({ records, totalAmount, totalLiters })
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
