const STORAGE_KEY = 'fuel_records'
const USER_KEY = 'fuel_user_profile'

function getAll() {
  return wx.getStorageSync(STORAGE_KEY) || []
}

function saveAll(records) {
  wx.setStorageSync(STORAGE_KEY, records)
}

function add(record) {
  const records = getAll()
  record.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
  record.createTime = new Date().toISOString()
  record.liters = record.price > 0 ? (record.amount / record.price).toFixed(2) : '0.00'
  records.unshift(record)
  saveAll(records)
  return record
}

function update(id, data) {
  const records = getAll()
  const idx = records.findIndex(r => r.id === id)
  if (idx === -1) return null
  if (data.amount != null && data.price != null && Number(data.price) > 0) {
    data.liters = (data.amount / data.price).toFixed(2)
  } else if (data.price != null && Number(data.price) === 0) {
    data.liters = '0.00'
  }
  records[idx] = { ...records[idx], ...data }
  saveAll(records)
  return records[idx]
}

function remove(id) {
  const records = getAll().filter(r => r.id !== id)
  saveAll(records)
  return records
}

function getById(id) {
  return getAll().find(r => r.id === id) || null
}

function getUserProfile() {
  return wx.getStorageSync(USER_KEY) || {}
}

function saveUserProfile(profile) {
  wx.setStorageSync(USER_KEY, profile)
}

module.exports = {
  getAll,
  saveAll,
  add,
  update,
  remove,
  getById,
  getUserProfile,
  saveUserProfile
}
